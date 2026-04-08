export const selectors = {
  nav: {
    // Target the hover-effect envelope icon in the top-right nav bar
    messagesIcon: 'app-nav-bar-top .right-side i.fa-envelope.hover-effect',
    refreshIcon: 'div.messages-nav-wrapper i.fa-arrows-rotate.pointer.blue-1',
  },
  dialogs: {
    container: 'div.message-list.noselect',
    item: 'div.message-list.noselect > a',
    badge: 'div.badge'
  },
  chat: {
    container: 'div.message-content-list',
    messageCollection: 'app-group-message-collection.message-collection',
    userMessage: 'app-group-message-collection.message-collection app-group-message:not(.my-message)',
    assistantMessage: 'app-group-message-collection.message-collection app-group-message.my-message',
    text: 'div.message-text',
    attachmentGroup: 'app-group-message-attachment',
    photo: 'app-group-message-attachment app-media.image',
    video: 'app-group-message-attachment app-media.image video, app-group-message-attachment app-media.image div.play-icon',
    gif: 'app-embedded-content > app-tenor-embed > app-tenor-media',
    audio: 'div.audio-wrapper > audio.audio'
  },
  header: {
    container: 'app-messages-conversation-route div.message-content-header',
    
  },
  composer: {
    textarea: 'div.message-input-container textarea.message-input',
    send: 'app-button.send-button',
    sendEnabled: 'app-button.send-button.can-send'
  },
  
}


