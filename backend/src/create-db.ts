import { Client } from 'pg';

const run = async () => {
  // Connect to the default 'postgres' database to create the new database
  const client = new Client({
    connectionString: 'postgresql://postgres:Motupatl1*@localhost:5432/postgres',
  });

  try {
    await client.connect();
    console.log('Connected to default postgres database.');
    
    // Check if database exists
    const res = await client.query("SELECT 1 FROM pg_database WHERE datname = 'snapsplit'");
    if (res.rowCount === 0) {
        console.log("Creating database 'snapsplit'...");
        // Cannot run CREATE DATABASE inside a transaction block, so we use execute directly or ensure no transaction is active
        await client.query('CREATE DATABASE snapsplit');
        console.log("Database 'snapsplit' created successfully.");
    } else {
        console.log("Database 'snapsplit' already exists.");
    }
  } catch (err) {
    console.error('Error creating database:', err);
  } finally {
    await client.end();
  }
};

run();
