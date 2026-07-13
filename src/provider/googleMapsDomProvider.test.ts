import { beforeEach, describe, expect, it } from 'vitest';

import enFixture from '../../tests/fixtures/maps/en.html?raw';
import ruFixture from '../../tests/fixtures/maps/ru.html?raw';
import ukFixture from '../../tests/fixtures/maps/uk.html?raw';
import { GoogleMapsDomProvider } from './googleMapsDomProvider';

describe('GoogleMapsDomProvider', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('detects feed and references without class selectors', () => {
    document.body.innerHTML = enFixture;
    const provider = new GoogleMapsDomProvider(
      document,
      () => 'https://www.google.com/maps/search/clinics',
      10,
    );
    const detection = provider.detectPage();
    expect(detection.ok && detection.value.feedDetected).toBe(true);
    const references = provider.listCardReferences();
    expect(references.ok && references.value).toHaveLength(1);
    expect(references.ok && references.value[0]?.sourceReference).toContain(
      '/maps/place/Alpha+Clinic',
    );
  });

  it('parses an English fixture', async () => {
    document.body.innerHTML = enFixture;
    const provider = new GoogleMapsDomProvider(
      document,
      () => 'https://www.google.com/maps/place/Alpha+Clinic/@50.45,30.52,15z',
    );
    const result = await provider.parseCurrentCard({
      sourceReference: 'www.google.com/maps/place/Alpha+Clinic',
      mapsUrl: 'https://www.google.com/maps/place/Alpha+Clinic',
    });
    expect(result.ok && result.value).toMatchObject({
      name: 'Alpha Clinic',
      category: 'Dental clinic',
      rating: 4.7,
      reviewCount: 123,
      phone: '+12025550123',
      website: 'https://alpha.example',
      businessStatus: 'open',
      latitude: 50.45,
      longitude: 30.52,
    });
  });

  it.each([
    ['uk', ukFixture, 'permanently_closed', 1240],
    ['ru', ruFixture, 'temporarily_closed', 87],
  ])('parses localized %s fixture', async (_locale, fixture, status, reviews) => {
    document.body.innerHTML = fixture;
    const provider = new GoogleMapsDomProvider(
      document,
      () => 'https://www.google.com/maps/place/test/@50,30,15z',
    );
    const result = await provider.parseCurrentCard({
      sourceReference: 'www.google.com/maps/place/test',
      mapsUrl: 'https://www.google.com/maps/place/test',
    });
    expect(result.ok && result.value.businessStatus).toBe(status);
    expect(result.ok && result.value.reviewCount).toBe(reviews);
  });

  it('returns a typed error for unsupported pages', () => {
    const provider = new GoogleMapsDomProvider(document, () => 'https://example.com');
    expect(provider.detectPage()).toMatchObject({
      ok: false,
      error: { code: 'unsupported_page', recoverable: false },
    });
  });

  it('reads machine-readable closed status', async () => {
    document.body.innerHTML =
      '<main role="main"><h1>Closed place</h1><div data-business-status="temporarily_closed"></div></main>';
    const provider = new GoogleMapsDomProvider(
      document,
      () => 'https://www.google.com/maps/place/closed',
    );
    const result = await provider.parseCurrentCard({
      sourceReference: 'www.google.com/maps/place/closed',
      mapsUrl: 'https://www.google.com/maps/place/closed',
    });
    expect(result.ok && result.value.businessStatus).toBe('temporarily_closed');
  });

  it('falls back to a search result card when the details panel does not open', async () => {
    document.body.innerHTML = `
      <main role="main">
        <div role="feed">
          <h1>Результати</h1>
          <article role="article">
            <a aria-label="Клініка Дельта" href="https://www.google.com/maps/place/Delta/data=!4m6!3m5!1sdelta!8m2!3d50.45!4d30.52">Клініка Дельта</a>
            <div><span role="img" aria-label="4,8 зірки">4,8</span><span>(42)</span></div>
            <div><span>Стоматологічна клініка</span><span>·</span><span>Хрещатик, 1</span></div>
            <div><span>Відчинено</span><span>·</span><span>+38 050 123 45 67</span></div>
            <a href="https://delta.example/">Сайт</a>
          </article>
        </div>
      </main>`;
    document
      .querySelector('a[href*="/maps/place/"]')
      ?.addEventListener('click', (event) => event.preventDefault());
    const provider = new GoogleMapsDomProvider(
      document,
      () => 'https://www.google.com/maps/search/dentists',
      5,
    );
    const references = provider.listCardReferences();
    expect(references.ok && references.value).toHaveLength(1);
    const reference = references.ok ? references.value[0] : null;
    expect(reference).not.toBeNull();
    if (!reference) return;

    const opened = await provider.openCard(reference);
    const result = await provider.parseCurrentCard(reference);

    expect(opened.ok).toBe(true);
    expect(result.ok && result.value).toMatchObject({
      name: 'Клініка Дельта',
      category: 'Стоматологічна клініка',
      rating: 4.8,
      reviewCount: 42,
      address: 'Хрещатик, 1',
      phone: '+380501234567',
      website: 'https://delta.example',
      latitude: 50.45,
      longitude: 30.52,
    });
    expect(provider.getDiagnostics()).toMatchObject({
      detailsPanelDetected: false,
      parserVersion: 'gmaps-dom-v2',
      lastError: null,
    });
  });
});
