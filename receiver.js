const DEBUG = true; // Set to true while testing to debug via chrome://inspect
const LOG_TAG = 'CustomReceiver';

const context = cast.framework.CastReceiverContext.getInstance();
const playerManager = context.getPlayerManager();
const castDebugLogger = cast.debug.CastDebugLogger.getInstance();

const { MessageType, StreamType, PlayerState, Command } = cast.framework.messages;
const EventType = cast.framework.events.EventType;
const SystemEventType = cast.framework.system.EventType;

const logoOverlay = document.getElementById('logo-overlay');
let isLiveContent = false;

function log(level, message) { 
  if (DEBUG) castDebugLogger[level](LOG_TAG, message); 
}

context.addEventListener(SystemEventType.READY, () => {
  if (DEBUG) {
    castDebugLogger.setEnabled(true);
    castDebugLogger.showDebugLogs(true);
    log('info', 'Receiver READY');
  }
});

// Intercept LOAD request safely
playerManager.setMessageInterceptor(MessageType.LOAD, (loadRequest) => {
  if (!loadRequest || !loadRequest.media) {
    log('error', 'Invalid Load Request');
    return loadRequest;
  }

  const media = loadRequest.media;

  // Ensure contentUrl is using HTTPS (HTTP gets blocked as mixed-content)
  if (media.contentUrl && media.contentUrl.startsWith('http://')) {
    media.contentUrl = media.contentUrl.replace('http://', 'https://');
  }

  // Detect Live vs VOD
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

// Intercept PAUSE and SEEK
playerManager.setMessageInterceptor(MessageType.PAUSE, (req) => isLiveContent ? null : req);
playerManager.setMessageInterceptor(MessageType.SEEK, (req) => isLiveContent ? null : req);

// Handle Player State Changes
playerManager.addEventListener(EventType.PLAYER_STATE_CHANGED, (event) => {
  log('info', `Player state changed to: ${event.playerState}`);
  if (event.playerState === PlayerState.PAUSED) {
    logoOverlay.classList.add('visible');
  } else {
    logoOverlay.classList.remove('visible');
  }
});

// Capture and log Media Player Errors directly on TV screen / console
playerManager.addEventListener(EventType.ERROR, (event) => {
  log('error', `Media Player Error: ${JSON.stringify(event)}`);
});

const options = new cast.framework.CastReceiverOptions();
options.maxInactivity = 600;
context.start(options);
