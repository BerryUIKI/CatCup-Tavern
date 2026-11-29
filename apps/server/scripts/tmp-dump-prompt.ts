import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { parseCardBuffer } from '@catcup/compat-st';
import { resolvePersona } from '@catcup/shared';
import { buildPrompt } from '../src/prompt/builder.js';

const root = process.argv[2]!;
const profile = path.join(root, 'profiles', '1c50c5cd-18a4-4cfe-b966-52d8bd07a4e2');
const settingsRaw = JSON.parse(await readFile(path.join(profile, 'settings.json'), 'utf8'));
const persona = resolvePersona({ personas: settingsRaw.personas, activePersonaId: settingsRaw.activePersonaId });

const parsed = parseCardBuffer(await readFile(path.join(profile, 'characters', '姐姐.png')), '姐姐.png');
const chatText = await readFile(path.join(profile, 'chats', '姐姐', '姐姐 - 2026-11-29_05-59-01.jsonl'), 'utf8');
const lines = chatText.split(/\r?\n/).filter(Boolean).slice(1).map((l) => JSON.parse(l));

const character: any = {
    id: '姐姐', fileName: '姐姐.png', format: 'png', name: parsed.card.name || '姐姐',
    creator: '', tags: [], fav: false, spec: parsed.spec, hasCharacterBook: false,
    createdAt: 0, updatedAt: 0, avatarUrl: '', card: parsed.card, rawCard: parsed.raw, scope: 'profile',
};

const result = buildPrompt({
    character,
    messages: lines,
    persona,
    settings: { contextSize: 32768, maxTokens: 2048, temperature: 1, topP: 1, stream: true },
});
console.log(JSON.stringify(result.messages, null, 1));
