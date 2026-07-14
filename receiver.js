const DEBUG = false;
const LOG_TAG = 'CustomReceiver';

const context = cast.framework.CastReceiverContext.getInstance();
const playerManager = context.getPlayerManager();
const castDebugLogger = cast.debug.CastDebugLogger.getInstance();

// EventType lives in cast.framework.events, NOT cast.framework.messages.
const { MessageType, StreamType, PlayerState, Command } = cast.framework.messages;
const EventType = cast.framework.events.EventType;
const SystemEventType = cast.framework.system.EventType;

const logoOverlay = document.getElementById('logo-overlay');
let isLiveContent = false;

function log(level, message) { if (DEBUG) castDebugLogger[level](LOG_TAG, message); }

context.addEventListener(SystemEventType.READY, () => {
  if (DEBUG && !castDebugLogger.debugOverlayElement_) {
    castDebugLogger.setEnabled(true);
    castDebugLogger.showDebugLogs(true);
    castDebugLogger.clearDebugLogs();
    log('info', 'Receiver READY');
  }
});

playerManager.setMessageInterceptor(MessageType.LOAD, (loadRequest) => {
  const media = (loadRequest && loadRequest.media) || {};
  isLiveContent =
    media.streamType === StreamType.LIVE ||
    (media.customData && media.customData.contentType === 'LiveTV');

  if (isLiveContent) {
    playerManager.removeSupportedMediaCommands(
      Command.PAUSE | Command.SEEK | Command.QUEUE_NEXT | Command.QUEUE_PREV, true);
    log('warn', 'Live TV detected -> pause/seek/queue LOCKED');
  } else {
    playerManager.setSupportedMediaCommands(
      Command.ALL_BASIC_MEDIA | Command.QUEUE_NEXT | Command.QUEUE_PREV, true);
    log('info', 'VOD detected -> full controls enabled');
  }
  return loadRequest;
});

playerManager.setMessageInterceptor(MessageType.PAUSE, (req) => isLiveContent ? null : req);
playerManager.setMessageInterceptor(MessageType.SEEK, (req) => isLiveContent ? null : req);

playerManager.addEventListener(EventType.PLAYER_STATE_CHANGED, (event) => {
  if (event.playerState === PlayerState.PAUSED) {
    logoOverlay.classList.add('visible');
    log('info', 'Paused -> logo shown');
  } else {
    logoOverlay.classList.remove('visible');
  }
});

const options = new cast.framework.CastReceiverOptions();
options.maxInactivity = 600;
context.start(options);