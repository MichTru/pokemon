import {catalog} from './engine.mjs';

// Keep illustrations outside Supabase's public Data API. Only the server reads them.
export async function initializeCatalog(db) {
  const pooled = typeof db.connect === 'function' && typeof db.exec !== 'function';
  const client = pooled ? await db.connect() : db;
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(7583462)');
    await client.query('CREATE SCHEMA IF NOT EXISTS porcemons');
    await client.query(`CREATE TABLE IF NOT EXISTS porcemons.species (
      id integer PRIMARY KEY CHECK(id>0),
      name text NOT NULL, gen integer NOT NULL, types jsonb NOT NULL, category text NOT NULL,
      photo bytea CHECK(octet_length(photo) <= 524288), revision integer NOT NULL DEFAULT 0
    )`);
    await client.query(`INSERT INTO porcemons.species(id,name,gen,types,category)
      SELECT id,name,gen,types,category FROM jsonb_to_recordset($1::jsonb)
        AS s(id integer,name text,gen integer,types jsonb,category text)
      ON CONFLICT(id) DO NOTHING`,[JSON.stringify(catalog)]);
    await client.query('COMMIT');
  } catch(e) {
    await client.query('ROLLBACK');
    throw e;
  } finally { if(pooled)client.release() }
}
export async function sharedCatalog(db) {
  const {rows}=await db.query('SELECT id,name,gen,types,category,photo IS NOT NULL AS available,revision FROM porcemons.species ORDER BY id');
  if(rows.length!==catalog.length || rows.some((r,i)=>r.id!==i+1)) throw Error('Catalogo incompleto');
  return rows.map(({available,revision,...item})=>available?{...item,photo:'/art/'+item.id+'?v='+revision}:item);
}
