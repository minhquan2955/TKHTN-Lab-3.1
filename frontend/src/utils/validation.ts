export interface HysteresisValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateHysteresisThresholds(input: {
  soilOn: number;
  soilOff: number;
  tempOn: number;
  tempOff: number;
  lightOn: number;
  lightOff: number;
}): HysteresisValidationResult {
  const errors: Record<string, string> = {};

  if (!Number.isInteger(input.soilOn) || input.soilOn < 0 || input.soilOn > 99) {
    errors.soilOn = 'Ngưỡng bật tưới phải là số nguyên từ 0 đến 99%';
  }
  if (!Number.isInteger(input.soilOff) || input.soilOff < 1 || input.soilOff > 100) {
    errors.soilOff = 'Ngưỡng tắt tưới phải là số nguyên từ 1 đến 100%';
  }
  if (input.soilOn >= input.soilOff) {
    errors.soilOn = 'Ngưỡng bật tưới (soilOn) phải nhỏ hơn ngưỡng tắt (soilOff)';
  }

  if (Number.isNaN(input.tempOff) || input.tempOff < 0 || input.tempOff >= 60) {
    errors.tempOff = 'Ngưỡng tắt quạt phải từ 0 đến < 60°C';
  }
  if (Number.isNaN(input.tempOn) || input.tempOn <= 0 || input.tempOn > 60) {
    errors.tempOn = 'Ngưỡng bật quạt phải từ > 0 đến 60°C';
  }
  if (input.tempOff >= input.tempOn) {
    errors.tempOn = 'Ngưỡng bật quạt (tempOn) phải lớn hơn ngưỡng tắt (tempOff)';
  }

  if (!Number.isInteger(input.lightOn) || input.lightOn < 0 || input.lightOn > 99) {
    errors.lightOn = 'Ngưỡng bật đèn phải là số nguyên từ 0 đến 99%';
  }
  if (!Number.isInteger(input.lightOff) || input.lightOff < 1 || input.lightOff > 100) {
    errors.lightOff = 'Ngưỡng tắt đèn phải là số nguyên từ 1 đến 100%';
  }
  if (input.lightOn >= input.lightOff) {
    errors.lightOn = 'Ngưỡng bật đèn (lightOn) phải nhỏ hơn ngưỡng tắt (lightOff)';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}
