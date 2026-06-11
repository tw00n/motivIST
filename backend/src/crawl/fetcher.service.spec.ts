import { FetcherService } from './fetcher.service';

describe('FetcherService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('returns HTML, metadata, text content, and checksum', async () => {
    global.fetch = jest.fn().mockResolvedValue(
      new Response('<html><head><title>Sample</title></head><body>Hello DGIST</body></html>', {
        status: 200,
        headers: {
          'content-type': 'text/html; charset=utf-8',
        },
      }),
    );

    const service = new FetcherService();

    const page = await service.fetch('https://example.test/page');

    expect(page).toMatchObject({
      url: 'https://example.test/page',
      title: 'Sample',
      textContent: 'Hello DGIST',
      statusCode: 200,
      contentType: 'text/html; charset=utf-8',
    });
    expect(page.checksum).toHaveLength(64);
  });
});
