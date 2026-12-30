import fs from 'fs';
import path from 'path';
import type { VpsBlueprintFile } from '../src/types';

const PY_PROJECT_DIR = path.resolve(process.cwd(), 'artikshop_py');

function detectLanguage(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.py') return 'python';
  if (ext === '.sql') return 'sql';
  if (ext === '.html') return 'html';
  if (ext === '.css') return 'css';
  if (ext === '.js') return 'javascript';
  if (ext === '.svg') return 'xml';
  if (ext === '.md') return 'markdown';
  if (ext === '.service' || ext === '.example') return 'ini';
  return 'text';
}

function detectCategory(relPath: string): string {
  if (relPath.startsWith('migrations/')) return 'База данных';
  if (relPath.startsWith('templates/')) return 'Шаблоны Jinja2';
  if (relPath.startsWith('static/')) return 'Статика CSS/JS/SVG';
  if (relPath.startsWith('deploy/')) return 'Systemd / Caddy';
  if (relPath.endsWith('.py')) return 'Python / FastAPI / aiogram 3';
  return 'Конфигурация';
}

function collectFiles(dir: string, root: string, out: VpsBlueprintFile[]): void {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, root, out);
    } else if (entry.isFile()) {
      const rel = path.relative(root, full).replace(/\\/g, '/');
      out.push({
        path: rel,
        language: detectLanguage(rel),
        category: detectCategory(rel),
        description: `Файл ${rel} проекта ARTIKSHOP (/opt/artikshop)`,
        content: fs.readFileSync(full, 'utf8'),
      });
    }
  }
}

export function getVpsBlueprintFiles(): VpsBlueprintFile[] {
  const files: VpsBlueprintFile[] = [];
  collectFiles(PY_PROJECT_DIR, PY_PROJECT_DIR, files);
  return files.sort((a, b) => a.path.localeCompare(b.path));
}
