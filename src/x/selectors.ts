export const X_SELECTORS = {
  timelineArticle: '[data-testid="tweet"], article[data-testid="tweet"], article',
  postText: '[data-testid="tweetText"], [data-testid="tweet-text"], .tweet-text',
  postTime: "time",
  postAuthor: '[data-testid="User-Name"], [data-testid="user-name"], .user-name',
  dmThread: '[data-testid="conversation"], [data-testid="dm-thread"], .dm-thread',
  dmMessage: '[data-testid="messageEntry"], [data-testid="message"], .message',
  dmComposer: '[data-testid="dmComposerTextInput"], [contenteditable="true"], textarea',
  dmSendButton: '[data-testid="dmComposerSendButton"], button:has-text("Send"), button:has-text("发送")',
  threadRecipient: '[data-testid="conversationInfo"], [data-testid="thread-recipient"], .thread-recipient'
} as const;
