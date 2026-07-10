// Single source of truth for colors, spacing, and type sizes.
// Every screen imports from here so the whole app changes together.
export const colors = {
  primary: '#0F766E',      // Annalog teal — headers, active tab, buttons
  primarySoft: '#E4F3F1',  // pale tint for chips and highlights
  primaryDark: '#0B5A54',  // pressed states, dark header bands
  green: '#1B9E62',        // success / completed / "given"
  greenSoft: '#E2F4EB',
  amber: '#B97E1E',        // pending / warning
  amberSoft: '#F9F0DC',
  danger: '#C64A3D',       // allergies, overdue, DNR
  dangerSoft: '#F9E9E7',
  bg: '#F3F6F7',           // app background
  card: '#FFFFFF',
  border: '#E3E9EB',
  text: '#132125',
  textMuted: '#5F7278',
  // aliases used by the EHR screens (contract names)
  success: '#1B9E62',
  successSoft: '#E2F4EB',
  warning: '#B97E1E',
  warningSoft: '#F9F0DC',
  info: '#2563EB',
  infoSoft: '#E7EEFD',
  surface: '#FFFFFF',
  // per-service accents (suite/services.js keeps its own copies for tiles)
  track: '#2743F0',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 22 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

export const type = {
  title: { fontSize: 24, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  heading: { fontSize: 17, fontWeight: '700', color: colors.text },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  caption: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
};

// Soft elevation used on cards; react-native-web maps these to box-shadow.
export const shadow = {
  shadowColor: '#12303a',
  shadowOpacity: 0.06,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
};

// Shared card look used on every screen.
export const card = {
  backgroundColor: colors.card,
  borderRadius: radius.lg,
  padding: spacing.lg,
  borderWidth: 1,
  borderColor: colors.border,
  ...shadow,
};
