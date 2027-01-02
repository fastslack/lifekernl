import { describe, expect, it } from 'bun:test';
import { addableExtensions, officeExtensionRows } from './office-extensions.js';

const x = (id: string, type = 'module', status = 'active') => ({ id, name: id.toUpperCase(), type, status });
const all = [x('c'), x('a'), x('b'), x('s', 'skill'), x('t', 'theme'), x('off', 'module', 'disabled'), { ...x('growth'), manifest: { office: 'office/growth.json' } }];

describe('office extensions', () => {
	it('lists the creator first and drops what is not installed', () => {
		expect(officeExtensionRows(all, 'b', ['a', 'gone']).map((r) => [r.id, r.owner])).toEqual([['b', true], ['a', false]]);
		expect(officeExtensionRows(all, '', [])).toEqual([]);
	});
	it('offers running extensions an office can take, without the ones it has', () => {
		expect(addableExtensions(all, 'b', ['a'], 'en').map((r) => r.id)).toEqual(['c']);
	});
});
