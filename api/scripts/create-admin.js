// Crea (o actualiza) una cuenta de admin. Es la única forma de tener acceso al panel.
//
//   npm run admin:create
//   npm run admin:create -- --email vos@mail.com --name "Agustín" --share 50
//
// La contraseña se pide por consola (no queda en el historial de la terminal).
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { upsertAdmin } from '../src/services/userService.js';
import { prisma } from '../src/lib/prisma.js';

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

async function askHidden(rl, question) {
  // Oculta lo que se escribe reemplazándolo por asteriscos
  const write = rl._writeToOutput;
  rl._writeToOutput = (s) => (s.includes(question) ? write.call(rl, s) : write.call(rl, '*'));
  const answer = await rl.question(question);
  rl._writeToOutput = write;
  stdout.write('\n');
  return answer;
}

const rl = readline.createInterface({ input: stdin, output: stdout, terminal: true });
try {
  const email = (arg('email') ?? (await rl.question('Email: '))).trim().toLowerCase();
  const name = (arg('name') ?? (await rl.question('Nombre: '))).trim();
  const share = Number(arg('share') ?? ((await rl.question('% de la ganancia (ej. 50): ')) || 50));
  const password = arg('password') ?? (await askHidden(rl, 'Contraseña (mínimo 8): '));

  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error('Email inválido');
  if (name.length < 2) throw new Error('Escribí un nombre');
  if (!(share >= 0 && share <= 100)) throw new Error('El % tiene que ir de 0 a 100');
  if (password.length < 8) throw new Error('La contraseña tiene que tener al menos 8 caracteres');

  const user = await upsertAdmin({ email, name, password, sharePct: share });
  console.log(`Listo: ${user.name} <${user.email}> es admin (${user.sharePct} % de la ganancia).`);
} catch (err) {
  console.error(`No se pudo crear: ${err.message}`);
  process.exitCode = 1;
} finally {
  rl.close();
  await prisma.$disconnect();
}
