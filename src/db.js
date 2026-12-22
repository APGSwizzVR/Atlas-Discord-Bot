import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { cfg } from './config.js';
fs.mkdirSync(cfg.dataDir,{recursive:true}); fs.mkdirSync(cfg.backupDir,{recursive:true});
const db=new Database(path.join(cfg.dataDir,'atlas.sqlite'));
db.pragma('journal_mode = WAL'); db.pragma('foreign_keys = ON'); db.pragma('busy_timeout = 5000');
db.exec(`
CREATE TABLE IF NOT EXISTS warnings(id INTEGER PRIMARY KEY AUTOINCREMENT,guild_id TEXT NOT NULL,user_id TEXT NOT NULL,moderator_id TEXT NOT NULL,reason TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT(datetime('now')));
CREATE INDEX IF NOT EXISTS warnings_lookup ON warnings(guild_id,user_id,id DESC);
CREATE TABLE IF NOT EXISTS moderation_actions(id INTEGER PRIMARY KEY AUTOINCREMENT,guild_id TEXT NOT NULL,target_id TEXT,target_label TEXT,moderator_id TEXT NOT NULL,action TEXT NOT NULL,reason TEXT,metadata TEXT,created_at TEXT NOT NULL DEFAULT(datetime('now')));
CREATE INDEX IF NOT EXISTS actions_lookup ON moderation_actions(guild_id,id DESC);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT(datetime('now')));
`);
const addW=db.prepare('INSERT INTO warnings(guild_id,user_id,moderator_id,reason) VALUES(?,?,?,?)');
const listW=db.prepare('SELECT id,moderator_id AS moderatorId,reason,created_at AS createdAt FROM warnings WHERE guild_id=? AND user_id=? ORDER BY id DESC LIMIT 20');
const countW=db.prepare('SELECT COUNT(*) AS count FROM warnings WHERE guild_id=? AND user_id=?');
const clearW=db.prepare('DELETE FROM warnings WHERE guild_id=? AND user_id=?');
const addA=db.prepare('INSERT INTO moderation_actions(guild_id,target_id,target_label,moderator_id,action,reason,metadata) VALUES(?,?,?,?,?,?,?)');
const getS=db.prepare('SELECT value FROM settings WHERE key=?');
const setS=db.prepare("INSERT INTO settings(key,value,updated_at) VALUES(?,?,datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=datetime('now')");
export const store={
 warn:(g,u,m,r)=>addW.run(g,u,m,r).lastInsertRowid,
 warnings:(g,u)=>({total:countW.get(g,u).count,items:listW.all(g,u)}),
 clearWarnings:(g,u)=>clearW.run(g,u).changes,
 audit:a=>addA.run(a.guildId,a.targetId||null,a.targetLabel||null,a.moderatorId,a.action,a.reason||null,a.metadata?JSON.stringify(a.metadata):null),
 setting:k=>getS.get(k)?.value??null,setSetting:(k,v)=>setS.run(k,String(v)),
 async backup(){const file=path.join(cfg.backupDir,`atlas-${new Date().toISOString().replaceAll(':','-')}.sqlite`);await db.backup(file);return file;},
 close:()=>db.close()
};
