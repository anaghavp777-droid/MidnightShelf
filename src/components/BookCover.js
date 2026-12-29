import { memo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';

const coverUrl = (id) => `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;

/**
 * Tactile hardcover clothbound book cover with:
 * - recessed cream paper page block on the right edge
 * - embossed left spine crease & gold inner hairline frame
 * - bespoke text-free oil-painting plates with smooth feathered scrim & crisp typography
 * - vintage Gutenberg cover scans rendered cleanly without colliding overlay text
 * - optional silk bookmark ribbon & reading progress badge
 */
function BookCover({
  item,
  style,
  compact = false,
  progress = 0, // 0..1
  showRibbon = false,
  showText = true,
}) {
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const pct = Math.round(Math.min(1, Math.max(0, progress)) * 100);
  const hasArt = Boolean(item.art);
  const showOverlayMeta = showText && !compact && (hasArt || fallbackFailed);

  return (
    <View style={[s.outer, style]}>
      {/* Stacked cream paper page edges visible along right side & bottom */}
      <View style={[s.pageBlockRight, compact && s.pageBlockCompact]}>
        <View style={s.pageLine} />
        <View style={[s.pageLine, { left: 2 }]} />
        <View style={[s.pageLine, { left: 4 }]} />
      </View>

      {/* Main hardcover jacket */}
      <View style={[s.cover, { backgroundColor: item.color || '#2A1D2E' }]}>
        {/* Illustrated highlight plate (local bundled art preferred, Gutenberg URL fallback) */}
        {hasArt ? (
          <Image
            source={item.art}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={250}
          />
        ) : (
          !fallbackFailed && (
            <Image
              source={coverUrl(item.id)}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              cachePolicy="disk"
              transition={200}
              onError={() => setFallbackFailed(true)}
            />
          )
        )}

        {/* Smooth 6-step feathered bottom gradient only on bespoke plates (or cloth fallback) */}
        {showOverlayMeta && (
          <View style={s.featheredScrim} pointerEvents="none">
            <View style={{ flex: 1, backgroundColor: '#09070D0F' }} />
            <View style={{ flex: 1, backgroundColor: '#09070D28' }} />
            <View style={{ flex: 1, backgroundColor: '#09070D4E' }} />
            <View style={{ flex: 1, backgroundColor: '#09070D80' }} />
            <View style={{ flex: 1, backgroundColor: '#09070DB2' }} />
            <View style={{ flex: 1.4, backgroundColor: '#09070DE0' }} />
          </View>
        )}

        {/* Inner embossed gold hairline border */}
        {!compact && <View style={s.goldFrame} pointerEvents="none" />}

        {/* Title & Author printed on bespoke plates & cloth fallbacks only (never collides with Gutenberg titles) */}
        {showOverlayMeta && (
          <View style={s.metaWrap}>
            <View style={s.eyebrowPill}>
              <Text style={s.eyebrow} numberOfLines={1}>
                {item.genre.toUpperCase()}
              </Text>
            </View>
            <View style={s.spacer} />
            <Text style={s.title} numberOfLines={3}>
              {item.title}
            </Text>
            <View style={s.tinyRule} />
            <Text style={s.author} numberOfLines={1}>
              {item.author}
            </Text>
          </View>
        )}

        {/* Left cloth spine hinge shadow + subtle sheen highlight */}
        <View style={s.spineShadow} pointerEvents="none" />
        <View style={s.spineHighlight} pointerEvents="none" />

        {/* Subtle reading progress badge */}
        {!compact && pct > 0 && (
          <View style={s.pctBadge}>
            <Text style={s.pctText}>{pct}%</Text>
          </View>
        )}
      </View>

      {/* Silk bookmark ribbon hanging gently from bottom edge when reading */}
      {showRibbon && (
        <View style={s.ribbon} pointerEvents="none">
          <View style={s.ribbonNotch} />
        </View>
      )}
    </View>
  );
}

export default memo(BookCover);

const s = StyleSheet.create({
  outer: {
    position: 'relative',
    aspectRatio: 0.67,
    width: '100%',
    paddingRight: 6,
    paddingBottom: 2,
  },
  pageBlockRight: {
    position: 'absolute',
    right: 0,
    top: 4,
    bottom: 5,
    width: 7,
    backgroundColor: '#DDD3BE',
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    overflow: 'hidden',
  },
  pageBlockCompact: {
    width: 4,
    top: 2,
    bottom: 3,
  },
  pageLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 1,
    backgroundColor: '#A99C8548',
  },
  cover: {
    flex: 1,
    borderRadius: 5,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 8 },
    shadowOpacity: 0.55,
    shadowRadius: 10,
    borderWidth: 1,
    borderColor: '#FFFFFF18',
  },
  featheredScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '46%',
  },
  goldFrame: {
    position: 'absolute',
    top: 7,
    right: 7,
    bottom: 7,
    left: 13,
    borderWidth: 0.75,
    borderColor: '#E4B85B55',
    borderRadius: 2,
  },
  metaWrap: {
    flex: 1,
    paddingLeft: 18,
    paddingRight: 11,
    paddingTop: 12,
    paddingBottom: 13,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    backgroundColor: '#0E0C13C4',
    borderWidth: 0.7,
    borderColor: '#E4B85B55',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  spacer: { flex: 1 },
  eyebrow: {
    color: '#E4B85B',
    fontSize: 8.5,
    letterSpacing: 1.4,
    fontWeight: '700',
  },
  title: {
    color: '#F5EFE2',
    fontSize: 15.5,
    lineHeight: 19,
    fontFamily: 'serif',
    fontWeight: '700',
    textShadowColor: '#000000CC',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  tinyRule: {
    width: 24,
    height: 1.2,
    backgroundColor: '#E4B85B',
    marginVertical: 6,
    opacity: 0.85,
  },
  author: {
    color: '#E4B85B',
    fontSize: 10.5,
    fontFamily: 'serif',
    opacity: 0.95,
  },
  spineShadow: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 10,
    backgroundColor: '#00000066',
  },
  spineHighlight: {
    position: 'absolute',
    left: 10,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: '#FFFFFF24',
  },
  pctBadge: {
    position: 'absolute',
    top: 9,
    right: 9,
    backgroundColor: '#0E0C13CC',
    borderWidth: 0.8,
    borderColor: '#E4B85B88',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  pctText: {
    color: '#E4B85B',
    fontSize: 9,
    fontWeight: '700',
  },
  ribbon: {
    position: 'absolute',
    bottom: -10,
    right: 22,
    width: 12,
    height: 18,
    backgroundColor: '#9E2A3B',
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
    elevation: 4,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  ribbonNotch: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderBottomWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: '#1E1614',
  },
});
