import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addClockSample, clockOffset, type ClockSample } from '#lib/sala/clock.ts';

test('clockOffset: sem amostras, diferença 0', () => {
	assert.equal(clockOffset([]), 0);
});

test('clockOffset: vale a maior amostra (a de menor atraso de rede)', () => {
	let samples: ClockSample[] = [];
	samples = addClockSample(samples, { at: 0, offset: -120 });
	samples = addClockSample(samples, { at: 1000, offset: -40 });
	samples = addClockSample(samples, { at: 2000, offset: -90 });
	assert.equal(clockOffset(samples), -40);
});

test('addClockSample: amostras fora da janela de 30s saem', () => {
	let samples: ClockSample[] = [];
	samples = addClockSample(samples, { at: 0, offset: 500 });
	samples = addClockSample(samples, { at: 1000, offset: -40 });
	samples = addClockSample(samples, { at: 40000, offset: -300 });
	assert.equal(clockOffset(samples), -300);
	assert.deepEqual(samples, [{ at: 40000, offset: -300 }]);
});

test('addClockSample: janela configurável', () => {
	let samples: ClockSample[] = [];
	samples = addClockSample(samples, { at: 0, offset: 10 }, 500);
	samples = addClockSample(samples, { at: 400, offset: 5 }, 500);
	assert.equal(clockOffset(samples), 10);
	samples = addClockSample(samples, { at: 600, offset: 1 }, 500);
	assert.equal(clockOffset(samples), 5);
});

test('addClockSample: guarda no máximo as 20 mais recentes', () => {
	let samples: ClockSample[] = [];
	for (let i = 0; i < 25; i++) samples = addClockSample(samples, { at: i, offset: i === 0 ? 999 : -i });
	assert.equal(samples.length, 20);
	assert.equal(samples[0]?.at, 5);
	assert.equal(clockOffset(samples), -5);
});
