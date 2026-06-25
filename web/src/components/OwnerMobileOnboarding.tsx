import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { User } from '../api/types';
import { BrandMark } from './brand';

const androidApkUrl = (import.meta.env.VITE_ANDROID_APK_URL ?? '').trim();

type Props = {
  user: User;
  onLogout: () => void;
  onOpenAccount: () => void;
};

const onboardingSteps = [
  {
    title: 'Download Android app',
    body: 'Install the Autonexis owner app on your Android phone. The mobile app is the owner workspace for vehicles, telemetry, alerts, service requests, notifications, and maintenance history.',
  },
  {
    title: 'Install and sign in',
    body: 'Sign in with your Autonexis owner account. New Google accounts are created as vehicle-owner accounts; administrator and specialist access is provided separately.',
  },
  {
    title: 'Get vehicle activation QR from administrator',
    body: 'A service center or administrator registers the vehicle and IoT module first, then issues a one-time vehicle activation QR for that specific vehicle.',
  },
  {
    title: 'Scan activation QR in Android',
    body: 'Use Connect vehicle in the Android app to scan the activation QR. This connects the registered vehicle to your owner account.',
  },
  {
    title: 'Start monitoring',
    body: 'After the IoT module starts sending telemetry, the Android app shows current status, incidents, service requests, notifications, and maintenance history.',
  },
];

export function OwnerMobileOnboarding({ user, onLogout, onOpenAccount }: Props) {
  const [apkQrDataUrl, setApkQrDataUrl] = useState<string | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    setApkQrDataUrl(null);
    setQrError(null);

    if (!androidApkUrl) {
      return () => {
        isCurrent = false;
      };
    }

    QRCode.toDataURL(androidApkUrl, {
      errorCorrectionLevel: 'M',
      margin: 2,
      width: 220,
    })
      .then((dataUrl) => {
        if (isCurrent) {
          setApkQrDataUrl(dataUrl);
        }
      })
      .catch(() => {
        if (isCurrent) {
          setQrError('Could not generate the APK download QR for this environment.');
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  return (
    <div className="owner-onboarding-page">
      <header className="workspace-header owner-onboarding-header">
        <BrandMark mode="full" size={46} label="Autonexis" />
        <div className="workspace-actions">
          <button className="secondary-button" type="button" onClick={onOpenAccount}>
            Account
          </button>
          <button className="secondary-button" type="button" onClick={onLogout}>
            Log out
          </button>
        </div>
      </header>

      <main className="owner-onboarding-main">
        <section className="owner-onboarding-hero" aria-labelledby="owner-onboarding-title">
          <div className="owner-onboarding-copy">
            <p className="eyebrow">Owner mobile onboarding</p>
            <h1 id="owner-onboarding-title">Use Autonexis from the Android app.</h1>
            <p>
              Web is the onboarding and information channel for vehicle owners. Your daily monitoring workspace is the Android app, where vehicles, telemetry, alerts, service requests, notifications, and maintenance history are available.
            </p>
            <p className="owner-onboarding-signed-in">
              Signed in as <strong>{user.email}</strong>
            </p>
          </div>

          <aside className="owner-apk-card" aria-labelledby="apk-download-title">
            <p className="eyebrow">Download channel</p>
            <h2 id="apk-download-title">Download Android app</h2>
            {androidApkUrl ? (
              <>
                <div className="owner-qr-frame">
                  {apkQrDataUrl ? (
                    <img src={apkQrDataUrl} alt="QR code for downloading the Autonexis demo Android APK" />
                  ) : (
                    <div className="owner-qr-placeholder">Preparing APK QR...</div>
                  )}
                </div>
                {qrError && <p className="error-box">{qrError}</p>}
                <a className="primary-button link-button" href={androidApkUrl} rel="noreferrer" target="_blank">
                  Download APK
                </a>
                <p className="muted">
                  This QR downloads the demo Android APK. It does not connect a vehicle.
                </p>
              </>
            ) : (
              <div className="info-box">
                Demo APK link is not configured for this environment.
              </div>
            )}
          </aside>
        </section>

        <section className="owner-onboarding-section" aria-labelledby="qr-distinction-title">
          <div className="section-heading compact-heading">
            <p className="eyebrow">Two different QR codes</p>
            <h2 id="qr-distinction-title">APK download QR and vehicle activation QR are not the same.</h2>
          </div>
          <div className="owner-distinction-grid">
            <article className="owner-info-card">
              <h3>APK QR</h3>
              <p>Downloads the Android application package for this demo environment.</p>
            </article>
            <article className="owner-info-card">
              <h3>Vehicle activation QR</h3>
              <p>Connects one registered vehicle and IoT module to your authenticated owner account.</p>
            </article>
          </div>
        </section>

        <section className="owner-onboarding-section" aria-labelledby="owner-steps-title">
          <div className="section-heading compact-heading">
            <p className="eyebrow">Owner setup</p>
            <h2 id="owner-steps-title">Five steps to start monitoring.</h2>
          </div>
          <ol className="owner-step-list">
            {onboardingSteps.map((step, index) => (
              <li key={step.title}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="owner-onboarding-section owner-demo-note" aria-labelledby="demo-iot-title">
          <div>
            <p className="eyebrow">IoT setup</p>
            <h2 id="demo-iot-title">The IoT module is prepared by the administrator or service center.</h2>
            <p>
              In production, the vehicle device is installed and registered before the owner receives an activation QR. In the bachelor-project demo, this device can be represented by the verified Wokwi/ESP32 simulator publishing telemetry through MQTT.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
