export type Locale = 'en' | 'uk';
export type LanguageMode = 'system' | Locale;

type TextBlock = {
  title: string;
  body: string;
};

type WorkflowStep = TextBlock;

type PreviewMetric = {
  label: string;
  value: string;
};

export type LocaleMessages = {
  brand: {
    name: string;
    purpose: string;
  };
  language: {
    label: string;
    system: string;
    english: string;
    ukrainian: string;
  };
  common: {
    account: string;
    logout: string;
    close: string;
  };
  app: {
    loadingWorkspaceTitle: string;
    loadingWorkspaceBody: string;
    sessionErrorTitle: string;
    sessionExpired: string;
    failedToLoadUser: string;
    backToLogin: string;
  };
  auth: {
    brandHeading: string;
    brandBody: string;
    emailDivider: string;
    modeLabel: string;
    loginTab: string;
    registerTab: string;
    emailLabel: string;
    passwordLabel: string;
    firstNameLabel: string;
    lastNameLabel: string;
    submitLogin: string;
    submitRegister: string;
    submitting: string;
    failed: string;
    googleRegionLabel: string;
    googleLoading: string;
    googleExchangeInProgress: string;
    googleUnavailable: string;
    googleInvalidCredential: string;
    googleNotConfigured: string;
    googleRolePolicy: string;
  };
  account: {
    button: string;
    heading: string;
    close: string;
    emailLabel: string;
    roleLabel: string;
    passwordMethod: string;
    googleMethod: string;
    enabled: string;
    notEnabled: string;
    connected: string;
    notConnected: string;
    loading: string;
    refreshError: string;
    linkHeading: string;
    linkExplanation: string;
    linkNotConfigured: string;
    linkSuccess: string;
    googleRegionLabel: string;
    googleLoading: string;
    googleExchangeInProgress: string;
    googleUnavailable: string;
    googleInvalidCredential: string;
    roles: {
      vehicleOwner: string;
      technicalSpecialist: string;
      administrator: string;
      unknown: string;
    };
  };
  landing: {
    navigation: {
      ariaLabel: string;
      menu: string;
      about: string;
      capabilities: string;
      howItWorks: string;
      connectVehicle: string;
      signIn: string;
    };
    hero: {
      kicker: string;
      heading: string;
      supportingText: string;
      primaryAction: string;
      secondaryAction: string;
    };
    preview: {
      ariaLabel: string;
      label: string;
      vehicle: string;
      deviceOnline: string;
      overallStatus: string;
      updated: string;
      metrics: ReadonlyArray<PreviewMetric>;
    };
    about: {
      kicker: string;
      heading: string;
      body: string;
      points: ReadonlyArray<TextBlock>;
    };
    capabilities: {
      kicker: string;
      heading: string;
      items: ReadonlyArray<TextBlock>;
    };
    workflow: {
      kicker: string;
      heading: string;
      steps: ReadonlyArray<WorkflowStep>;
    };
    roles: {
      kicker: string;
      heading: string;
      items: ReadonlyArray<TextBlock>;
    };
    connect: {
      kicker: string;
      heading: string;
      body: string;
      steps: ReadonlyArray<string>;
      contactHeading: string;
      contactConfigured: string;
      contactFallback: string;
      contactAction: string;
      infoHeading: string;
      infoRequired: ReadonlyArray<string>;
    };
    footer: {
      description: string;
      navigationLabel: string;
      copyright: string;
    };
  };
  ownerOnboarding: {
    account: string;
    logout: string;
    eyebrow: string;
    heading: string;
    body: string;
    signedInAs: string;
    downloadKicker: string;
    downloadHeading: string;
    qrAlt: string;
    qrPreparing: string;
    qrError: string;
    downloadAction: string;
    downloadNote: string;
    apkNotConfigured: string;
    distinctionKicker: string;
    distinctionHeading: string;
    apkQrTitle: string;
    apkQrBody: string;
    activationQrTitle: string;
    activationQrBody: string;
    setupKicker: string;
    setupHeading: string;
    steps: ReadonlyArray<TextBlock>;
    iotKicker: string;
    iotHeading: string;
    iotBody: string;
  };
};
