import {
  parseAIResponse,
  categorizeWithAI,
  isAIEnabled,
} from '../src/lib/server/ai-categorizer';

describe('parseAIResponse', () => {
  it('parses a plain JSON object with categorizations', () => {
    const content = JSON.stringify({
      categorizations: [
        { index: 0, category_name: 'Software & Subscriptions', is_deductible: true, confidence: 0.9 },
        { index: 1, category_name: 'Groceries', is_deductible: false, confidence: 0.8 },
      ],
    });
    const res = parseAIResponse(content);
    expect(res).toHaveLength(2);
    expect(res[0]).toMatchObject({ index: 0, categoryName: 'Software & Subscriptions', isDeductible: true });
  });

  it('parses a bare JSON array', () => {
    const res = parseAIResponse('[{"index":0,"category_name":"Rent (Home)","is_deductible":false,"confidence":0.7}]');
    expect(res).toHaveLength(1);
    expect(res[0].categoryName).toBe('Rent (Home)');
  });

  it('strips markdown fences and surrounding prose', () => {
    const content = 'Here you go:\n```json\n{"categorizations":[{"index":2,"category":"Dining Out","confidence":0.6}]}\n```\nDone.';
    const res = parseAIResponse(content);
    expect(res).toHaveLength(1);
    expect(res[0].categoryName).toBe('Dining Out');
  });

  it('drops malformed entries and clamps confidence', () => {
    const res = parseAIResponse('{"categorizations":[{"index":"x","category_name":"A"},{"index":1,"category_name":"B","confidence":5},{"index":2}] }');
    expect(res).toHaveLength(1);
    expect(res[0].confidence).toBe(1);
  });

  it('returns [] on garbage', () => {
    expect(parseAIResponse('not json at all')).toEqual([]);
    expect(parseAIResponse('')).toEqual([]);
  });
});

describe('categorizeWithAI', () => {
  const categories = [
    { id: 'c1', name: 'Software & Subscriptions', type: 'expense', is_deductible: true },
    { id: 'c2', name: 'Groceries', type: 'expense', is_deductible: false },
    { id: 'c3', name: 'Uncategorized', type: 'expense' },
  ];
  const txs = [
    { description: 'NETFLIX.COM 866-579-7172', amount: 4500, type: 'expense' },
    { description: 'GITHUB, INC.', amount: 2000, type: 'expense' },
  ];

  const originalFetch = global.fetch;
  const originalKey = process.env.OPENAI_API_KEY;

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = originalKey;
  });

  it('returns empty map when no API key', async () => {
    delete process.env.OPENAI_API_KEY;
    expect(isAIEnabled()).toBe(false);
    const res = await categorizeWithAI(txs, categories);
    expect(res.size).toBe(0);
    expect(global.fetch).toBe(originalFetch); // fetch never called
  });

  it('maps results by index and retries once on empty parse', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    let calls = 0;
    global.fetch = jest.fn(async () => {
      calls++;
      const body =
        calls === 1
          ? { choices: [{ message: { content: 'garbage' } }] }
          : {
              choices: [
                {
                  message: {
                    content: JSON.stringify({
                      categorizations: [
                        { index: 0, category_name: 'Software & Subscriptions', is_deductible: true, confidence: 0.9 },
                        { index: 1, category_name: 'Groceries', is_deductible: false, confidence: 0.7 },
                      ],
                    }),
                  },
                },
              ],
            };
      return { ok: true, json: async () => body } as Response;
    }) as unknown as typeof fetch;

    const res = await categorizeWithAI(txs, categories);
    expect(calls).toBe(2); // retried once
    expect(res.get(0)?.categoryName).toBe('Software & Subscriptions');
    expect(res.get(1)?.categoryName).toBe('Groceries');
  });

  it('returns empty map on fetch failure (never throws)', async () => {
    process.env.OPENAI_API_KEY = 'test-key';
    global.fetch = jest.fn(async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;

    const res = await categorizeWithAI(txs, categories);
    expect(res.size).toBe(0);
  });
});
