import { describe, it, expect, beforeEach } from 'vitest';
import { buildLiveQuestionMeta } from './useSaveQuestion';
import { useQuestionStore } from '../store/question.store';
import { useTreeStore } from '../store/tree.store';
import { useEditorStore } from '../store/editor.store';
import { queryClient } from '../queryClient';
import { MOVED_FROM_SKILL_FRAMEWORK, asCodes } from './useSkillFramework';

// Two skill frameworks storing skills in different fields (lern reads the last category's code).
function loadFrameworks() {
  queryClient.setQueryData(['competency-framework', 'fw_agro'], { categories: [{ code: 'cuisine', index: 1, terms: [] }] });
  queryClient.setQueryData(['competency-framework', 'fw_bakery'], { categories: [{ code: 'skill', index: 1, terms: [] }] });
}

// A saveable MCQ in a set whose skill framework is now Bakery; `question` is the question's own metadata.
function setUp(question: Record<string, unknown>) {
  useQuestionStore.setState({
    questionType: 'mcq', questionBody: '<p>2 + 2?</p>', options: [{ id: 'o1', body: '4', isCorrect: true }],
  });
  useTreeStore.setState({
    selectedNodeId: 'temp-q1',
    treeData: [{ identifier: 'qs1', metadata: { competencyFramework: 'fw_bakery' }, children: [] }] as never,
    treeCache: { 'temp-q1': question },
    activeNodeMeta: {},
  });
  useEditorStore.setState({
    editorConfig: { context: { channel: 'ch1', host: 'https://example.test', user: { id: 'u1' } } } as never,
  });
}

const saved = () => buildLiveQuestionMeta()?.questionMeta as Record<string, unknown>;

describe("a question's skill framework when its set has switched", () => {
  beforeEach(() => { queryClient.clear(); useQuestionStore.getState().resetQuestion(); loadFrameworks(); });

  // Regression: a question untouched since the set switched kept the old framework and its skills.
  it("moves an untouched question to the set's framework and clears its old skills", () => {
    setUp({ competencyFramework: 'fw_agro', cuisine: ['c_seed'] });
    expect(saved()).toMatchObject({ competencyFramework: 'fw_bakery', cuisine: [], skill: [] });
  });

  it("clears the old framework's skills when the question is re-tagged under the set's framework", () => {
    setUp({ competencyFramework: 'fw_bakery', [MOVED_FROM_SKILL_FRAMEWORK]: 'fw_agro', cuisine: ['c_seed'], skill: ['s_bake'] });
    expect(saved()).toMatchObject({ competencyFramework: 'fw_bakery', cuisine: [], skill: ['s_bake'] });
  });

  it("leaves a question already on the set's framework as it is (positive)", () => {
    setUp({ competencyFramework: 'fw_bakery', skill: ['s_bake'] });
    const out = saved();
    expect(out).toMatchObject({ competencyFramework: 'fw_bakery', skill: ['s_bake'] });
    expect(out).not.toHaveProperty('cuisine');
  });

  it("still moves the question when the old framework can't be read, leaving its unknown field alone (negative)", () => {
    setUp({ competencyFramework: 'fw_gone', cuisine: ['c_seed'] });
    const out = saved();
    expect(out).toMatchObject({ competencyFramework: 'fw_bakery', skill: [] });
    expect(out).not.toHaveProperty('cuisine');
  });

  it('never sends the editor-only re-tag note (negative)', () => {
    setUp({ competencyFramework: 'fw_bakery', [MOVED_FROM_SKILL_FRAMEWORK]: 'fw_agro', skill: ['s_bake'] });
    expect(saved()).not.toHaveProperty(MOVED_FROM_SKILL_FRAMEWORK);
  });
});

describe('asCodes', () => {
  it('drops empty codes from a stored list, so [""] is no skills', () => {
    expect(asCodes([''])).toEqual([]);
    expect(asCodes(['a', '', 'b'])).toEqual(['a', 'b']);
    expect(asCodes('a')).toEqual(['a']);
    expect(asCodes('')).toEqual([]);
  });
});
