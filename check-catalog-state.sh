#!/bin/bash
# Quick script to check catalog state

echo "=== Checking Backstage Catalog State ==="
echo ""

# Check if catalog files exist
echo "1. Catalog files in container:"
kubectl exec -n backstage deployment/backstage -- ls -lah /app/catalog*.yaml

echo ""
echo "2. Checking database for locations and entities:"
kubectl exec -n backstage deployment/backstage -- node -e "
const { Client } = require('pg');
const client = new Client({
  host: process.env.POSTGRES_HOST,
  port: process.env.POSTGRES_PORT,
  user: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB
});

(async () => {
  await client.connect();
  
  console.log('\\n--- Locations in database ---');
  const locations = await client.query('SELECT entity_ref FROM catalog.refresh_state LIMIT 10');
  console.log('Total locations:', locations.rowCount);
  locations.rows.forEach(r => console.log('  -', r.entity_ref));
  
  console.log('\\n--- Entities in database ---');
  const entities = await client.query('SELECT entity_ref FROM catalog.final_entities LIMIT 20');
  console.log('Total entities:', entities.rowCount);
  entities.rows.forEach(r => console.log('  -', r.entity_ref));
  
  await client.end();
  process.exit(0);
})().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
"

echo ""
echo "3. Checking app-config.yaml catalog section:"
kubectl exec -n backstage deployment/backstage -- grep -A 20 "^catalog:" /app/app-config.yaml
