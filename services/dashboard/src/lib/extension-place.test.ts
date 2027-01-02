import { describe, expect, it } from 'bun:test';
import { placeOf, placeSections, type ExtensionPlace } from './extension-place.js';

describe('placeOf', () => {
  it('reads what the manifest ships before its type', () => {
    expect(placeOf('module', 'growth', { category: 'productivity', office: 'seed/office.json', agents: ['a'] })).toBe('office');
    expect(placeOf('module', 'x', { frontend: { officeTabs: [{}] } })).toBe('office');
    expect(placeOf('module', 'x', { category: 'social', tags: ['for-office'] })).toBe('office');
    expect(placeOf('module', 'blender', { category: 'ai', agents: ['a'] })).toBe('agent');
  });
  it('a plain "office" tag is a topic, not a place', () => {
    expect(placeOf('module', 'repos', { category: 'productivity', tags: ['office'] })).toBe('app');
  });
  it('falls back to type, then slug, then category, then app', () => {
    expect(placeOf('skill', 'x', null)).toBe('agent');
    expect(placeOf('llm-provider', 'x', { category: 'ai' })).toBe('system');
    expect(placeOf('theme', 'x', null)).toBe('look');
    expect(placeOf('module', 'twitter', { category: 'crm' })).toBe('connection');
    expect(placeOf('module', 'telegram', { category: 'channels' })).toBe('connection');
    expect(placeOf('module', 'tasks', { category: 'productivity' })).toBe('app');
    expect(placeOf('module', 'x', null)).toBe('app');
  });
});

describe('placeSections', () => {
  const card = (place: ExtensionPlace, name: string) => ({ place, name });
  const cards = [card('app', 'b'), card('office', 'z'), card('app', 'a'), card('app', 'c')];
  it('orders sections and names, and skips empty ones', () => {
    const s = placeSections(cards, {}, 0);
    expect(s.map((x) => x.place)).toEqual(['office', 'app']);
    expect(s[1].cards.map((c) => c.name)).toEqual(['a', 'b', 'c']);
  });
  it('caps a closed section and keeps its total', () => {
    expect(placeSections(cards, {}, 2)[1]).toMatchObject({ total: 3, cards: [{ name: 'a' }, { name: 'b' }] });
    expect(placeSections(cards, { app: true }, 2)[1].cards).toHaveLength(3);
  });
});
