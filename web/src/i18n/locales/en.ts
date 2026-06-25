import type { LocaleMessages } from '../types';

export const en = {
  brand: {
    name: 'Autonexis',
    purpose: 'Vehicle technical condition monitoring',
  },
  auth: {
    emailDivider: 'or continue with email',
    googleRegionLabel: 'Google sign-in',
    googleLoading: 'Loading Google sign-in...',
    googleExchangeInProgress: 'Signing in with Google...',
    googleUnavailable: 'Google sign-in is temporarily unavailable. You can still use email and password.',
    googleInvalidCredential: 'Google did not return a valid sign-in credential. Please try again.',
    googleNotConfigured: 'Google sign-in is not configured for this local environment.',
    googleRolePolicy: 'New Google accounts are created as vehicle-owner accounts. Technical specialists and administrators should use credentials provided by the administrator.',
  },
  account: {
    button: 'Account',
    heading: 'Account / Sign-in methods',
    close: 'Close',
    emailLabel: 'Email',
    roleLabel: 'Role',
    passwordMethod: 'Password sign-in',
    googleMethod: 'Google sign-in',
    enabled: 'Enabled',
    notEnabled: 'Not enabled',
    connected: 'Connected',
    notConnected: 'Not connected',
    loading: 'Loading sign-in methods...',
    refreshError: 'Failed to load sign-in methods.',
    linkHeading: 'Connect Google account',
    linkExplanation: 'Connect the Google account that uses the same email address as your current Autonexis account. Linking adds another sign-in method and does not change your role or account data.',
    linkNotConfigured: 'Google account linking is not configured for this web environment.',
    linkSuccess: 'Google sign-in method connected.',
    googleRegionLabel: 'Google account linking',
    googleLoading: 'Loading Google account linking...',
    googleExchangeInProgress: 'Connecting Google account...',
    googleUnavailable: 'Google linking is temporarily unavailable.',
    googleInvalidCredential: 'Google did not return a valid credential. Please try again.',
  },
  landing: {
    navigation: {
      ariaLabel: 'Public navigation',
      menu: 'Open navigation menu',
      about: 'About',
      capabilities: 'Capabilities',
      howItWorks: 'How it works',
      connectVehicle: 'Connect a vehicle',
      signIn: 'Sign in',
    },
    hero: {
      kicker: 'Vehicle telemetry made readable',
      heading: 'Know your vehicle before a warning becomes a breakdown.',
      supportingText:
        'Autonexis connects vehicle telemetry, intelligent incident detection, and technical specialists in one clear monitoring workflow.',
      primaryAction: 'Sign in to Autonexis',
      secondaryAction: 'How to connect a vehicle',
    },
    preview: {
      ariaLabel: 'Illustrative Autonexis product preview',
      label: 'Illustrative product preview',
      vehicle: 'Toyota Corolla',
      deviceOnline: 'Device online',
      overallStatus: 'Overall status: Normal',
      updated: 'Updated a few seconds ago',
      metrics: [
        { label: 'Engine temperature', value: '84.9 °C' },
        { label: 'Battery voltage', value: '12.6 V' },
        { label: 'Vibration level', value: '0.8' },
      ],
    },
    about: {
      kicker: 'What Autonexis does',
      heading: 'A focused workflow for vehicle condition monitoring.',
      body:
        'Autonexis receives telemetry from an installed IoT module, evaluates warning and critical thresholds, preserves incident history, and helps an owner communicate with a technical specialist.',
      points: [
        {
          title: 'Telemetry from the vehicle',
          body: 'An installed IoT module sends vehicle metrics into the monitoring workflow.',
        },
        {
          title: 'Threshold-based incidents',
          body: 'Warning and critical conditions are tracked as incidents with stabilization history.',
        },
        {
          title: 'Owner and specialist coordination',
          body: 'Owners can create service requests and specialists can record diagnostic results.',
        },
      ],
    },
    capabilities: {
      kicker: 'Implemented capabilities',
      heading: 'Built around the current Autonexis product scope.',
      items: [
        {
          title: 'Real-time telemetry monitoring',
          body: 'Review recent vehicle metrics from the connected IoT module.',
        },
        {
          title: 'Stabilized alert incidents',
          body: 'Track active, cleared, and resolved incidents without duplicate noise.',
        },
        {
          title: 'Service-request workflow',
          body: 'Create and assign diagnostic requests for owned or assigned vehicles.',
        },
        {
          title: 'Specialist-confirmed resolution',
          body: 'Cleared incidents become resolved only after technical confirmation.',
        },
        {
          title: 'Maintenance history',
          body: 'Owners can review service records connected to their vehicles.',
        },
        {
          title: 'In-app notifications and administrative audit',
          body: 'Important updates are recorded for owners, and administrator actions are auditable.',
        },
      ],
    },
    workflow: {
      kicker: 'How it works',
      heading: 'From telemetry to confirmed repair.',
      steps: [
        {
          title: 'IoT module captures vehicle metrics.',
          body: 'The connected device measures technical condition data from the vehicle.',
        },
        {
          title: 'Autonexis evaluates incoming MQTT telemetry.',
          body: 'The backend compares incoming readings with configured warning and critical thresholds.',
        },
        {
          title: 'The owner reviews incidents and creates a service request.',
          body: 'The owner can follow incident state and ask for technical support.',
        },
        {
          title: 'A technical specialist records the result and confirms resolution.',
          body: 'The specialist documents the diagnostic outcome and resolves cleared incidents.',
        },
      ],
    },
    roles: {
      kicker: 'Product roles',
      heading: 'Clear workspaces for each participant.',
      items: [
        {
          title: 'Vehicle owner',
          body: 'Android-first monitoring for vehicles, incidents, service requests, notifications, and maintenance history.',
        },
        {
          title: 'Technical specialist',
          body: 'Assigned vehicles, diagnostic telemetry, maintenance records, service requests, and incident resolutions.',
        },
        {
          title: 'Administrator',
          body: 'User lifecycle, vehicle onboarding, request assignment, specialist data, and audit history.',
        },
      ],
    },
    connect: {
      kicker: 'Connect a vehicle',
      heading: 'Vehicle onboarding starts with the Android app and an administrator-issued QR.',
      body:
        'Owners use the Android app for monitoring. The administrator or service center registers the vehicle and IoT module first, then issues a vehicle activation QR that the owner scans in Android.',
      steps: [
        'Contact the system administrator.',
        'Administrator registers the vehicle and IoT device.',
        'An activation code or QR code is issued.',
        'Owner signs in to the Android app.',
        'Owner scans the QR code and claims the vehicle.',
      ],
      contactHeading: 'Need access?',
      contactConfigured: 'Use the configured contact address to ask the administrator about vehicle onboarding.',
      contactFallback: 'Contact the administrator provided by the service installer to start vehicle onboarding.',
      contactAction: 'Contact administrator',
      infoHeading: 'Typical information required',
      infoRequired: [
        'Owner name',
        'Vehicle make and model',
        'Year',
        'Registration plate',
        'Preferred contact information',
      ],
    },
    footer: {
      description: 'Vehicle telemetry, incident tracking, service requests, and specialist-confirmed resolution in one monitoring workflow.',
      navigationLabel: 'Footer navigation',
      copyright: '© {year} Autonexis. All rights reserved.',
    },
  },
} satisfies LocaleMessages;
