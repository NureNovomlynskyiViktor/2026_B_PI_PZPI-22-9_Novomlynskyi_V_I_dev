BEGIN;

INSERT INTO users (
    id,
    role_id,
    email,
    password_hash,
    full_name,
    is_active,
    created_at,
    updated_at
)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    '00000000-0000-0000-0000-000000000001',
    'demo.owner@autonexis.local',
    NULL,
    'Demo Vehicle Owner',
    TRUE,
    '2026-06-15T09:00:00Z',
    '2026-06-15T09:00:00Z'
)
ON CONFLICT DO NOTHING;

INSERT INTO vehicles (
    id,
    owner_id,
    vin,
    brand,
    model,
    year,
    license_plate,
    created_at,
    updated_at
)
VALUES (
    '22222222-2222-2222-2222-222222222222',
    '11111111-1111-1111-1111-111111111111',
    'DEMOAUTONEXIS0001',
    'Autonexis',
    'Demo Car',
    2024,
    'DEMO-001',
    '2026-06-15T09:05:00Z',
    '2026-06-15T09:05:00Z'
)
ON CONFLICT DO NOTHING;

INSERT INTO devices (
    id,
    vehicle_id,
    device_uid,
    name,
    status,
    last_seen_at,
    created_at,
    updated_at
)
VALUES (
    '33333333-3333-3333-3333-333333333333',
    '22222222-2222-2222-2222-222222222222',
    'esp32-demo-001',
    'Demo ESP32',
    'active',
    '2026-06-15T10:20:00Z',
    '2026-06-15T09:10:00Z',
    '2026-06-15T10:20:00Z'
)
ON CONFLICT DO NOTHING;

INSERT INTO telemetry_records (
    vehicle_id,
    device_id,
    measured_at,
    received_at,
    engine_temperature,
    battery_voltage,
    vibration_level,
    rpm,
    speed,
    fuel_level
)
SELECT
    seed.vehicle_id::UUID,
    seed.device_id::UUID,
    seed.measured_at::TIMESTAMPTZ,
    seed.received_at::TIMESTAMPTZ,
    seed.engine_temperature,
    seed.battery_voltage,
    seed.vibration_level,
    seed.rpm,
    seed.speed,
    seed.fuel_level
FROM (
    VALUES
        (
            '22222222-2222-2222-2222-222222222222',
            '33333333-3333-3333-3333-333333333333',
            '2026-06-15T10:00:00Z',
            '2026-06-15T10:00:01Z',
            82.50,
            13.90,
            1.200,
            1800,
            45.00,
            68.00
        ),
        (
            '22222222-2222-2222-2222-222222222222',
            '33333333-3333-3333-3333-333333333333',
            '2026-06-15T10:05:00Z',
            '2026-06-15T10:05:01Z',
            87.20,
            13.80,
            1.500,
            2200,
            62.00,
            67.50
        ),
        (
            '22222222-2222-2222-2222-222222222222',
            '33333333-3333-3333-3333-333333333333',
            '2026-06-15T10:10:00Z',
            '2026-06-15T10:10:01Z',
            92.40,
            13.70,
            2.100,
            2600,
            78.00,
            66.80
        ),
        (
            '22222222-2222-2222-2222-222222222222',
            '33333333-3333-3333-3333-333333333333',
            '2026-06-15T10:15:00Z',
            '2026-06-15T10:15:01Z',
            96.80,
            13.60,
            2.600,
            2900,
            86.00,
            66.20
        ),
        (
            '22222222-2222-2222-2222-222222222222',
            '33333333-3333-3333-3333-333333333333',
            '2026-06-15T10:20:00Z',
            '2026-06-15T10:20:01Z',
            94.10,
            13.70,
            1.900,
            2400,
            70.00,
            65.70
        )
) AS seed (
    vehicle_id,
    device_id,
    measured_at,
    received_at,
    engine_temperature,
    battery_voltage,
    vibration_level,
    rpm,
    speed,
    fuel_level
)
WHERE NOT EXISTS (
    SELECT 1
    FROM telemetry_records existing
    WHERE existing.vehicle_id = seed.vehicle_id::UUID
      AND existing.device_id = seed.device_id::UUID
      AND existing.measured_at = seed.measured_at::TIMESTAMPTZ
);

INSERT INTO threshold_settings (
    id,
    vehicle_id,
    parameter,
    warning_value,
    critical_value,
    created_at,
    updated_at
)
VALUES
    (
        '55555555-5555-5555-5555-555555555551',
        '22222222-2222-2222-2222-222222222222',
        'engine_temperature',
        90.000,
        105.000,
        '2026-06-15T09:15:00Z',
        '2026-06-15T09:15:00Z'
    ),
    (
        '55555555-5555-5555-5555-555555555552',
        '22222222-2222-2222-2222-222222222222',
        'battery_voltage',
        12.200,
        11.500,
        '2026-06-15T09:15:00Z',
        '2026-06-15T09:15:00Z'
    ),
    (
        '55555555-5555-5555-5555-555555555553',
        '22222222-2222-2222-2222-222222222222',
        'vibration_level',
        1.500,
        1.800,
        '2026-06-15T09:15:00Z',
        '2026-06-15T09:15:00Z'
    ),
    (
        '55555555-5555-5555-5555-555555555554',
        '22222222-2222-2222-2222-222222222222',
        'rpm',
        2200.000,
        3500.000,
        '2026-06-15T09:15:00Z',
        '2026-06-15T09:15:00Z'
    )
ON CONFLICT (id) DO UPDATE SET
    vehicle_id = EXCLUDED.vehicle_id,
    parameter = EXCLUDED.parameter,
    warning_value = EXCLUDED.warning_value,
    critical_value = EXCLUDED.critical_value,
    updated_at = EXCLUDED.updated_at;

INSERT INTO alerts (
    id,
    vehicle_id,
    telemetry_record_id,
    type,
    severity,
    status,
    message,
    recommendation,
    created_at,
    resolved_at
)
SELECT
    '44444444-4444-4444-4444-444444444441',
    telemetry.vehicle_id,
    telemetry.id,
    'engine_temperature',
    'warning',
    'active',
    'Engine temperature is above the warning threshold.',
    'Reduce engine load and monitor the temperature.',
    '2026-06-15T10:12:00Z',
    NULL
FROM telemetry_records telemetry
WHERE telemetry.vehicle_id = '22222222-2222-2222-2222-222222222222'
  AND telemetry.device_id = '33333333-3333-3333-3333-333333333333'
  AND telemetry.measured_at = '2026-06-15T10:10:00Z'
ON CONFLICT (id) DO NOTHING;

INSERT INTO alerts (
    id,
    vehicle_id,
    telemetry_record_id,
    type,
    severity,
    status,
    message,
    recommendation,
    created_at,
    resolved_at
)
SELECT
    '44444444-4444-4444-4444-444444444442',
    telemetry.vehicle_id,
    telemetry.id,
    'vibration_level',
    'critical',
    'active',
    'Vehicle vibration reached a critical level.',
    'Stop the vehicle safely and inspect the engine and mounting components.',
    '2026-06-15T10:17:00Z',
    NULL
FROM telemetry_records telemetry
WHERE telemetry.vehicle_id = '22222222-2222-2222-2222-222222222222'
  AND telemetry.device_id = '33333333-3333-3333-3333-333333333333'
  AND telemetry.measured_at = '2026-06-15T10:15:00Z'
ON CONFLICT (id) DO NOTHING;

INSERT INTO alerts (
    id,
    vehicle_id,
    telemetry_record_id,
    type,
    severity,
    status,
    message,
    recommendation,
    created_at,
    resolved_at
)
SELECT
    '44444444-4444-4444-4444-444444444443',
    telemetry.vehicle_id,
    telemetry.id,
    'battery_voltage',
    'warning',
    'resolved',
    'Battery voltage temporarily dropped below the expected level.',
    'Check battery terminals during the next maintenance inspection.',
    '2026-06-15T10:03:00Z',
    '2026-06-15T10:08:00Z'
FROM telemetry_records telemetry
WHERE telemetry.vehicle_id = '22222222-2222-2222-2222-222222222222'
  AND telemetry.device_id = '33333333-3333-3333-3333-333333333333'
  AND telemetry.measured_at = '2026-06-15T10:00:00Z'
ON CONFLICT (id) DO NOTHING;

COMMIT;
