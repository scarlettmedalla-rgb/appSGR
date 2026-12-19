import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evidenceAction, evidenceReceipt, evidenceStage } from '../src/utils/evidenceFlow.ts';

const work = { status: 'EN_PROGRESO', tubeStatus: 'En proceso', validationStatus: 'Approved' };

test('bloquea el ingreso sin validar, revisión, falta de etapa y cierre definitivo', () => {
  for (const override of [
    { validationStatus: 'Pending' }, { validationStatus: 'Requires correction' },
    { validationStatus: 'Rejected' }, { intakeBlockReason: 'Ingreso pendiente' },
    { tubeStatus: undefined }, { tubeStatus: 'Realizado' }, { awaitingReview: true },
    { status: 'EN_REVISION' }, { status: 'RECHAZADO' }, { status: 'CUMPLIDO' },
    { status: 'APROBADO' },
  ]) {
    const commitment = { ...work, ...override };
    assert.equal(evidenceStage(commitment).mode, 'locked');
    assert.equal(evidenceAction(commitment, true, 'image'), null);
    assert.equal(evidenceAction(commitment, false, 'image'), null);
  }
});

test('tras aprobar el ingreso permite solo respaldos hasta comenzar la gestión', () => {
  for (const tubeStatus of ['Ingresado', 'Pendiente']) {
    const early = { ...work, tubeStatus };
    assert.equal(evidenceAction(early, false, 'image'), 'adjuntar');
    assert.equal(evidenceAction(early, false, 'pdf'), 'adjuntar');
    assert.equal(evidenceAction(early, true, 'image'), null);
  }
});

test('el cierre exige una decisión explícita y foto, incluso al corregir', () => {
  for (const status of ['EN_PROGRESO', 'OBSERVADO', 'ATRASADO']) {
    const current = { ...work, status };
    assert.equal(evidenceAction(current, true), null);
    assert.equal(evidenceAction(current, false), null);
    assert.equal(evidenceAction(current, false, 'image'), 'avance');
    assert.equal(evidenceAction(current, true, 'image'), 'solicitar_cierre');
    assert.equal(evidenceAction(current, false, 'pdf'), 'adjuntar');
    assert.equal(evidenceAction(current, true, 'pdf'), null);
  }
});

test('solo anuncia revisión cuando el servidor la confirma', () => {
  assert.equal(evidenceReceipt('avance', work).title, 'Avance guardado');
  assert.equal(evidenceReceipt('adjuntar', work).title, 'Respaldo guardado');
  assert.equal(evidenceReceipt('solicitar_cierre', work).title, 'Comprueba el folio');
  assert.equal(evidenceReceipt('solicitar_cierre', { ...work, awaitingReview: true }).title,
    'Cierre enviado a revisión');
});
