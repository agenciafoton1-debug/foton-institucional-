// Cria/atualiza as tabelas e faz a carga inicial sem subir o servidor: npm run migrate
import {migrate, seedAdmin, seedPosts, pool} from './db.mjs';
await migrate(); await seedAdmin(); await seedPosts(); await pool.end();
console.log('Banco pronto.');
