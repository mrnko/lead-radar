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
    expect(references.ok && references.value[0]?.sourceReference).toContain('/maps/place/Alpha+Clinic');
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
    document.body.innerHTML = '<main role="main"><h1>Closed place</h1><div data-business-status="temporarily_closed"></div></main>';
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
});
