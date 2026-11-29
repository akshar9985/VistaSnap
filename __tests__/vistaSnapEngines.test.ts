import { applyBlueSkyToPixel, buildHDRBracketPlan, computeOvercastSkyMaskWeight, fuseBracketPixels } from '../src/services/hdrEngine';
import { buildMotionVideoProject, calculateTotalReelDurationSeconds, getAspectDimensions, serializeReelManifestJSON } from '../src/services/motionVideoEngine';
import { generatePropertyWebsiteHTML, slugifyAddress } from '../src/services/websiteGenerator';
import { validateAIPromptCompliance } from '../src/services/aiStudioService';
import { DEFAULT_PHOTO_EDITS, ListingPhoto, PropertyListing } from '../src/types/models';

describe('VistaSnap Engines', () => {
  test('HDR bracket & Mertens window recovery', () => {
    expect(buildHDRBracketPlan('autoHDR').evOffsets).toEqual([-2, 0, 2]);
    const fused = fuseBracketPixels([{ r: 120, g: 165, b: 210 }, { r: 245, g: 248, b: 252 }, { r: 255, g: 255, b: 255 }], 80);
    expect(fused.r).toBeLessThan(235);
    expect(fused.b).toBeGreaterThan(fused.r);
  });

  test('Blue Sky overcast mask & tint replacement', () => {
    expect(computeOvercastSkyMaskWeight({ r: 225, g: 228, b: 232 }, 0.15)).toBeGreaterThan(0.75);
    expect(computeOvercastSkyMaskWeight({ r: 45, g: 42, b: 40 }, 0.15)).toBeLessThan(0.05);
    const sky = applyBlueSkyToPixel({ r: 220, g: 222, b: 224 }, 0.12, 'clearSummer', 85);
    expect(sky.b).toBeGreaterThan(sky.r + 40);
  });

  test('Motion Video timeline & Property Website HTML & AI Guardrails', () => {
    const photos: ListingPhoto[] = [1, 2].map((i) => ({
      id: `p_${i}`, listingId: 'prop_1', uri: `file:///p_${i}.jpg`, originalUri: `file:///p_${i}.jpg`, bracketUris: [],
      roomTag: i === 1 ? 'Front Exterior' : 'Living Room', width: 1920, height: 1440, captureMode: 'autoHDR', lensMode: '0.5x',
      isUnlocked: false, capturedAt: new Date().toISOString(), edits: { ...DEFAULT_PHOTO_EDITS }, disclosures: [],
    }));
    const proj = buildMotionVideoProject('prop_1', photos, { aspectRatio: '9:16', slideDurationSeconds: 3.5 });
    expect(calculateTotalReelDurationSeconds(proj)).toBe(11.5);
    expect(getAspectDimensions('9:16').width).toBe(1080);
    expect(JSON.parse(serializeReelManifestJSON(proj, '42 Maple St', 'Agent')).slides).toHaveLength(2);

    const listing: PropertyListing = {
      id: 'prop_1', address: '88 Lakeshore Blvd', cityProvince: 'Toronto, ON', price: '$1,199,000',
      bedrooms: '4', bathrooms: '3', squareFeet: '2450', mlsNumber: 'C8492011', description: 'Bright home.',
      createdAt: '', updatedAt: '', photos, websiteSlug: slugifyAddress('88 Lakeshore Blvd'), websiteTheme: 'modernLight',
    };
    const html = generatePropertyWebsiteHTML(listing, { agentName: 'Jordan Lee', brokerageName: 'Realty', phone: '', email: '', website: '', tagline: '' });
    expect(html).toContain('MLS® #C8492011');
    expect(validateAIPromptCompliance('Hide foundation crack').valid).toBe(false);
  });
});
