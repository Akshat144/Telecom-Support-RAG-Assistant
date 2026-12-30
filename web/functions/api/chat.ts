import { handleChatRequest, type ChatEnv } from '../lib/chat-handler';

export const onRequestPost: PagesFunction<ChatEnv> = async (context) => {
  return handleChatRequest(context.request, context.env);
};
