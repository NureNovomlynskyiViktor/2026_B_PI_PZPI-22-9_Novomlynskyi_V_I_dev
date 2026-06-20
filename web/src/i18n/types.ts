export type Locale = 'en' | 'uk';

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
  auth: {
    emailDivider: string;
    googleRegionLabel: string;
    googleLoading: string;
    googleExchangeInProgress: string;
    googleUnavailable: string;
    googleInvalidCredential: string;
    googleNotConfigured: string;
    googleRolePolicy: string;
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
};
