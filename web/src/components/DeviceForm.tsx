import { FormEvent, useState } from 'react';
import type { CreateDeviceRequest } from '../api/types';

type Props = {
  disabled: boolean;
  onSubmit: (request: CreateDeviceRequest) => Promise<void>;
};

export function DeviceForm({ disabled, onSubmit }: Props) {
  const [deviceUID, setDeviceUID] = useState('');
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmit({
        device_uid: deviceUID,
        name,
      });
      setDeviceUID('');
      setName('');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="panel form-grid" onSubmit={handleSubmit}>
      <h2>Create device</h2>
      <p className="muted">
        Devices are assigned to the selected vehicle and receive status
        <strong> active</strong> by default.
      </p>
      <label>
        Device UID
        <input
          value={deviceUID}
          onChange={(event) => setDeviceUID(event.target.value)}
          placeholder="esp32-user-001"
          required
          disabled={disabled}
        />
      </label>
      <label>
        Name
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="My ESP32"
          required
          disabled={disabled}
        />
      </label>
      <button
        className="primary-button"
        type="submit"
        disabled={disabled || isSubmitting}
      >
        {isSubmitting ? 'Creating...' : 'Create device'}
      </button>
    </form>
  );
}
