import { describe, expect, it } from 'vitest';
import { parseFileName } from './audio-metadata';
import { formatBytes, formatDuration, formatTotalDuration, initials } from './format';

describe('format utils', () => {
  it('formats song durations', () => {
    expect(formatDuration(215)).toBe('3:35');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(null)).toBe('–:––');
  });

  it('formats total durations', () => {
    expect(formatTotalDuration(600)).toBe('10 min');
    expect(formatTotalDuration(4980)).toBe('1 h 23 min');
  });

  it('formats sizes', () => {
    expect(formatBytes(5_160_000)).toBe('4.9 MB');
  });

  it('builds initials from usernames', () => {
    expect(initials('mario_rossi')).toBe('MR');
    expect(initials('test')).toBe('TE');
  });
});

describe('parseFileName', () => {
  it('splits "Artist - Title"', () => {
    expect(parseFileName('Neon Waves - Midnight Drive.mp3')).toEqual({ artist: 'Neon Waves', title: 'Midnight Drive' });
  });

  it('falls back to the file name as title', () => {
    expect(parseFileName('notte_estate.mp3')).toEqual({ title: 'notte estate', artist: '' });
  });
});
