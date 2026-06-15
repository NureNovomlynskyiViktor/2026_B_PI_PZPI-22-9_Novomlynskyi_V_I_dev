import { FormEvent, useState } from 'react';
import type { CreateVehicleRequest } from '../api/types';

type Props = {
  onSubmit: (request: CreateVehicleRequest) => Promise<void>;
};

export function VehicleForm({ onSubmit }: Props) {
  const [vin, setVin] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2020');
  const [licensePlate, setLicensePlate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmit({
        vin,
        brand,
        model,
        year: Number(year),
        license_plate: licensePlate,
      });
      setVin('');
      setBrand('');
      setModel('');
      setYear('2020');
      setLicensePlate('');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form className="panel form-grid" onSubmit={handleSubmit}>
      <h2>Create vehicle</h2>
      <label>
        VIN
        <input
          maxLength={17}
          value={vin}
          onChange={(event) => setVin(event.target.value)}
          placeholder="TESTVIN0000000001"
          required
        />
      </label>
      <div className="two-column">
        <label>
          Brand
          <input
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            placeholder="Toyota"
            required
          />
        </label>
        <label>
          Model
          <input
            value={model}
            onChange={(event) => setModel(event.target.value)}
            placeholder="Corolla"
            required
          />
        </label>
      </div>
      <div className="two-column">
        <label>
          Year
          <input
            min={1886}
            max={2100}
            type="number"
            value={year}
            onChange={(event) => setYear(event.target.value)}
            required
          />
        </label>
        <label>
          License plate
          <input
            value={licensePlate}
            onChange={(event) => setLicensePlate(event.target.value)}
            placeholder="AA1234BB"
            required
          />
        </label>
      </div>
      <button className="primary-button" type="submit" disabled={isSubmitting}>
        {isSubmitting ? 'Creating...' : 'Create vehicle'}
      </button>
    </form>
  );
}
