import test from 'node:test';
import assert from 'node:assert/strict';
import {commands} from '../src/commands.js';
test('the approved command inventory contains exactly 20 unique commands',()=>{
 const names=commands.map(c=>c.data.name);
 assert.equal(names.length,20);
 assert.equal(new Set(names).size,20);
 for(const name of ['flight','flights','flightcount','chart','playercount','ban','kick','timeout','mute','unban','unmute','warn','warnings','clearwarnings','purge','userinfo','stafflist','gameban','gamekick','gameunban'])assert.ok(names.includes(name),`Missing /${name}`);
});
