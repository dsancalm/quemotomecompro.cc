// Uso: npm run notices. Recibe por la entrada estándar el JSON de license-checker. El apartado del
// código copiado se escribe a mano y se conserva.
import { readFileSync, writeFileSync } from 'node:fs';
import { json } from 'node:stream/consumers';

interface Package {
  licenses: string;
  repository: string;
  licenseFile: string;
}

const packages = (await json(process.stdin)) as Record<string, Package>;
const sections = Object.entries(packages).map(
  ([name, { licenses, repository, licenseFile }]) =>
    `## ${name}\n\n- Licencia: ${licenses}\n- Origen: <${repository}>\n\n\`\`\`text\n${readFileSync(licenseFile, 'utf8').trim()}\n\`\`\`\n`,
);
const COPIED = '# Código copiado';
const [, copied = ''] = readFileSync('THIRD-PARTY-NOTICES.md', 'utf8').split(
  COPIED,
);
writeFileSync(
  'THIRD-PARTY-NOTICES.md',
  `# Avisos de terceros\n\nCódigo y fuentes de terceros que se envían al navegador. Generado con \`npm run notices\`.\nLas fuentes de datos y los autores de las fotos figuran en cada ficha.\n\n${sections.join('\n')}\n${COPIED}${copied}`,
);
