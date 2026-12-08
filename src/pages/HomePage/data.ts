export type InstagramCommunityProfile = {
  handle: string;
  caption: string;
};

export const instagramCommunityProfiles: InstagramCommunityProfile[] = [];

export const howItWorks = [
  {
    step: '01',
    title: 'Search Rooms',
    description: 'Find rooms that match your location and budget.',
  },
  {
    step: '02',
    title: 'Choose & Book',
    description: 'Select your room and book on a monthly basis.',
  },
  {
    step: '03',
    title: 'Move In',
    description: 'Move in and start your comfortable stay.',
  },
  {
    step: '04',
    title: 'Enjoy Living',
    description: 'Enjoy your space with peace of mind.',
  },
];

export const footerColumns = [
  {
    title: 'Explore',
    links: [
      { label: 'Browse rooms', href: '/room-list' },
      { label: 'How it works', href: '#how-it-works' },
      { label: 'Rooista help center', href: '/help' },
    ],
  },
  {
    title: 'For owners',
    links: [
      { label: 'List your room', href: '/owner/onboarding' },
      { label: 'Owner panel', href: '/owner-panel' },
    ],
  },
];
