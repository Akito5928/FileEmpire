import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTime, buildArgs } from '../src/command.js';
test('time', () => { assert.equal(parseTime('00:01:15.500'), 75500); assert.equal(parseTime('01:15'), 75000); assert.throws(() => parseTime('a')); });
test('args', () => { assert.equal(buildArgs({ op: 'mp3' }).output, 'output.mp3'); assert.throws(() => buildArgs({ op: 'crf', start: '5', end: '1' })); });
