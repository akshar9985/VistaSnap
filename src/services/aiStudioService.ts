import { AIStudioToolKind, CloudAIConfig, CREDIT_COSTS } from '../types/models';

export interface AIStudioToolDescriptor {
  kind: AIStudioToolKind;
  title: string;
  subtitle: string;
  creditCost: number;
  isOnDevice: boolean;
  defaultDisclosureLabel: string;
  requiresMLSDisclosure: boolean;
  iconName: string;
}

export const AI_STUDIO_TOOLS: AIStudioToolDescriptor[] = [
  { kind: 'blueSky', title: 'Blue Sky Replacement', subtitle: 'Turn grey, overcast skies into crisp sunny blue skies in one tap', creditCost: CREDIT_COSTS.blueSkyUnlock, isOnDevice: true, defaultDisclosureLabel: 'Blue Sky Enhanced', requiresMLSDisclosure: true, iconName: 'partly-sunny' },
  { kind: 'autoEnhance', title: '1-Tap Real Estate Polish', subtitle: 'Balances white walls, brightens shadows & recovers window detail', creditCost: 0, isOnDevice: true, defaultDisclosureLabel: 'HDR Balanced', requiresMLSDisclosure: false, iconName: 'sparkles' },
  { kind: 'lawnBoost', title: 'Lush Lawn Enhancer', subtitle: 'Restores natural green vibrancy to patchy exterior grass', creditCost: 0, isOnDevice: true, defaultDisclosureLabel: 'Lawn Color Enhanced', requiresMLSDisclosure: true, iconName: 'leaf' },
  { kind: 'virtualStaging', title: 'AI Virtual Staging', subtitle: 'Furnish empty rooms in Modern, Scandinavian, or Luxury style', creditCost: CREDIT_COSTS.aiVirtualStaging, isOnDevice: false, defaultDisclosureLabel: 'Virtually Staged', requiresMLSDisclosure: true, iconName: 'bed' },
  { kind: 'declutter', title: 'AI Room Decluttering', subtitle: 'Remove temporary clutter, cords & personal items cleanly', creditCost: CREDIT_COSTS.aiDeclutter, isOnDevice: false, defaultDisclosureLabel: 'Digitally Decluttered', requiresMLSDisclosure: true, iconName: 'brush' },
  { kind: 'twilightConvert', title: 'Day-to-Dusk Twilight', subtitle: 'Transform daytime exteriors into warm golden-blue twilight shots', creditCost: CREDIT_COSTS.aiTwilightConvert, isOnDevice: false, defaultDisclosureLabel: 'Virtual Twilight', requiresMLSDisclosure: true, iconName: 'moon' },
];

const BLOCKED_DEFECT_TERMS = ['crack', 'mold', 'water damage', 'foundation', 'remove wall', 'hide stain', 'power line'];

export function validateAIPromptCompliance(prompt: string): { valid: boolean; reason?: string } {
  const lower = prompt.toLowerCase();
  for (const term of BLOCKED_DEFECT_TERMS) {
    if (lower.includes(term)) {
      return { valid: false, reason: 'VistaSnap strictly blocks concealing structural defects or permanent property issues.' };
    }
  }
  return { valid: true };
}

export async function runCloudAIEnhancement(params: {
  tool: AIStudioToolKind;
  imageUri: string;
  stylePrompt: string;
  config: CloudAIConfig;
}): Promise<{ outputUri: string; note: string }> {
  const compliance = validateAIPromptCompliance(params.stylePrompt);
  if (!compliance.valid) throw new Error(compliance.reason);
  if (!params.config.consentGranted) throw new Error('Enable Cloud AI upload consent in Credits & Account before running generative tools.');
  const url = params.config.backendBaseUrl.trim();
  if (!url || !url.startsWith('https://')) throw new Error('Configure a valid HTTPS brokerage AI backend URL in Credits & Account.');
  if (!params.config.apiToken.trim()) throw new Error('Add your brokerage Cloud AI API token in Credits & Account.');

  const endpoint = `${url.replace(/\/+$/, '')}/v1/vistasnap/ai-transform`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.config.apiToken.trim()}`,
      'X-No-Model-Training': params.config.optOutTraining ? 'true' : 'false',
    },
    body: JSON.stringify({ tool: params.tool, imageUri: params.imageUri, prompt: params.stylePrompt, preserveArchitectureStrict: true }),
  });

  if (!response.ok) throw new Error(`Cloud AI backend returned HTTP ${response.status}.`);
  const payload = (await response.json()) as { outputUri?: string; message?: string };
  if (!payload.outputUri) throw new Error('Cloud AI backend response did not include outputUri.');
  return { outputUri: payload.outputUri, note: payload.message ?? 'Processed securely via brokerage HTTPS AI endpoint.' };
}
