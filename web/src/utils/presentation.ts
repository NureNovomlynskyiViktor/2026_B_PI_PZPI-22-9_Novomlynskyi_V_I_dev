import type { Locale, LocaleMessages, StructuredLabelKey } from '../i18n/types';

const languageModeStorageKey = 'autonexis_web_language_mode';

const timestampOptions: Intl.DateTimeFormatOptions = {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: 'short',
  year: 'numeric',
};

const enStructuredLabels: Record<StructuredLabelKey, string> = {
  active: 'Active',
  administrator: 'Administrator',
  assigned: 'Assigned',
  battery_and_electrical: 'Battery and electrical systems',
  battery_voltage: 'Battery voltage',
  battery_voltage_critical: 'Battery voltage critical',
  battery_voltage_warning: 'Battery voltage warning',
  cancelled: 'Cancelled',
  cleared: 'Cleared',
  completed: 'Completed',
  critical: 'Critical',
  engine_diagnostics: 'Engine diagnostics',
  engine_temperature: 'Engine temperature',
  engine_temperature_critical: 'Engine temperature critical',
  engine_temperature_warning: 'Engine temperature warning',
  fuel_level: 'Fuel level',
  fuel_level_critical: 'Fuel level critical',
  fuel_level_warning: 'Fuel level warning',
  fuel_system: 'Fuel system',
  general_maintenance: 'General maintenance',
  high: 'High',
  in_progress: 'In progress',
  iot_device_setup: 'IoT device setup',
  low: 'Low',
  normal: 'Normal',
  pending: 'Pending',
  resolved: 'Resolved',
  rpm: 'RPM',
  rpm_critical: 'RPM critical',
  rpm_warning: 'RPM warning',
  speed: 'Speed',
  technical_specialist: 'Technical specialist',
  vehicle_owner: 'Vehicle owner',
  vibration_analysis: 'Vibration analysis',
  vibration_level: 'Vibration level',
  vibration_level_critical: 'Vibration level critical',
  vibration_level_warning: 'Vibration level warning',
  warning: 'Warning',
};

const ukStructuredLabels: Record<StructuredLabelKey, string> = {
  active: 'Активний',
  administrator: 'Адміністратор',
  assigned: 'Призначено',
  battery_and_electrical: 'Акумулятор та електросистеми',
  battery_voltage: 'Напруга акумулятора',
  battery_voltage_critical: 'Критична напруга акумулятора',
  battery_voltage_warning: 'Попередження напруги акумулятора',
  cancelled: 'Скасовано',
  cleared: 'Стабілізовано',
  completed: 'Завершено',
  critical: 'Критичний',
  engine_diagnostics: 'Діагностика двигуна',
  engine_temperature: 'Температура двигуна',
  engine_temperature_critical: 'Критична температура двигуна',
  engine_temperature_warning: 'Попередження температури двигуна',
  fuel_level: 'Рівень пального',
  fuel_level_critical: 'Критичний рівень пального',
  fuel_level_warning: 'Попередження рівня пального',
  fuel_system: 'Паливна система',
  general_maintenance: 'Загальне обслуговування',
  high: 'Високий',
  in_progress: 'У роботі',
  iot_device_setup: 'Налаштування IoT-пристрою',
  low: 'Низький',
  normal: 'Середній',
  pending: 'Очікує',
  resolved: 'Вирішено',
  rpm: 'Об/хв',
  rpm_critical: 'Критичні оберти двигуна',
  rpm_warning: 'Попередження обертів двигуна',
  speed: 'Швидкість',
  technical_specialist: 'Технічний спеціаліст',
  vehicle_owner: 'Власник авто',
  vibration_analysis: 'Аналіз вібрації',
  vibration_level: 'Рівень вібрації',
  vibration_level_critical: 'Критичний рівень вібрації',
  vibration_level_warning: 'Попередження рівня вібрації',
  warning: 'Попередження',
};

function resolveCurrentLocale(locale?: Locale): Locale {
  if (locale) {
    return locale;
  }

  if (typeof window === 'undefined') {
    return 'en';
  }

  const languageMode = window.localStorage.getItem(languageModeStorageKey);
  if (languageMode === 'en' || languageMode === 'uk') {
    return languageMode;
  }

  return navigator.language.toLowerCase().startsWith('uk') ? 'uk' : 'en';
}

function labelsForLocale(locale?: Locale) {
  return resolveCurrentLocale(locale) === 'uk' ? ukStructuredLabels : enStructuredLabels;
}

export function formatTimestamp(
  value?: string | null,
  fallback = 'Not recorded',
  locale?: Locale,
) {
  if (!value?.trim()) {
    return fallback;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  const formatterLocale = resolveCurrentLocale(locale) === 'uk' ? 'uk-UA' : 'en-US';
  return new Intl.DateTimeFormat(formatterLocale, timestampOptions).format(date);
}

export function formatNumberWithUnit(
  value: number,
  unit: string,
  fractionDigits = 1,
) {
  const displayUnit =
    unit === 'deg C' || unit === 'C' || unit === '\u00b0C'
      ? '\u00b0C'
      : unit;

  return value.toFixed(fractionDigits) + ' ' + displayUnit;
}

export function formatStructuredLabel(
  value?: string | null,
  fallback = 'Not reported',
  labels?: Partial<Record<string, string>>,
  locale?: Locale,
) {
  if (!value?.trim()) {
    return fallback;
  }

  const normalized = value.trim();
  const localizedLabels: Partial<Record<string, string>> = labels ?? labelsForLocale(locale);
  return localizedLabels[normalized] ?? enStructuredLabels[normalized as StructuredLabelKey] ?? normalized
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatRoleLabel(
  role?: string | null,
  labels?: Partial<Record<string, string>>,
  locale?: Locale,
) {
  return formatStructuredLabel(role, 'Unknown role', labels, locale);
}

export function structuredLabelsForLocale(locale?: Locale): LocaleMessages['structuredLabels'] {
  return labelsForLocale(locale);
}
