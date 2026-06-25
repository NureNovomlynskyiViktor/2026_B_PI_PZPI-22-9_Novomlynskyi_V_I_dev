const userTimestampFormatter = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatTimestamp(
  value?: string | null,
  fallback = 'Not recorded',
) {
  if (!value?.trim()) {
    return fallback;
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return fallback;
  }

  return userTimestampFormatter.format(date);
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

export function formatStructuredLabel(value?: string | null, fallback = 'Not reported') {
  if (!value?.trim()) {
    return fallback;
  }

  const normalized = value.trim();
  const knownLabels: Record<string, string> = {
    administrator: 'Administrator',
    assigned: 'Assigned',
    battery_and_electrical: 'Battery and electrical systems',
    battery_voltage: 'Battery voltage',
    battery_voltage_critical: 'Battery voltage critical',
    battery_voltage_warning: 'Battery voltage warning',
    cancelled: 'Cancelled',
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
    rpm: 'RPM',
    rpm_critical: 'RPM critical',
    rpm_warning: 'RPM warning',
    technical_specialist: 'Technical specialist',
    vehicle_owner: 'Vehicle owner',
    vibration_analysis: 'Vibration analysis',
    vibration_level: 'Vibration level',
    vibration_level_critical: 'Vibration level critical',
    vibration_level_warning: 'Vibration level warning',
    warning: 'Warning',
  };

  return knownLabels[normalized] ?? normalized
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function formatRoleLabel(role?: string | null) {
  return formatStructuredLabel(role, 'Unknown role');
}