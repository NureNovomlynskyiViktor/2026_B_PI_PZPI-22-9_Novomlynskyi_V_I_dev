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

COMMIT;
