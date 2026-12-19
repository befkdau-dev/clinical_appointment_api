import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { isUUID } from 'class-validator';
import { Server, Socket } from 'socket.io';
import { DataStore } from '../common/data-store.js';
import { allowedOrigins } from '../common/security.js';

const originAllowed = (origin?: string) =>
  !origin || allowedOrigins().includes(origin);
const userRoom = (id: string) => `user:${id}`;
const doctorRoom = (id: string) => `doctor:${id}`;

/**
 * Real-time channel (Socket.IO). Clients connect with { auth: { token: accessToken } },
 * or with an "Authorization: Bearer <accessToken>" header.
 * Server events: "notification", "slotsChanged". Client events: "watchDoctor", "unwatchDoctor".
 */
@WebSocketGateway({
  maxHttpBufferSize: 10_000,
  cors: {
    origin: (
      origin: string | undefined,
      done: (e: null, ok: boolean) => void,
    ) => done(null, originAllowed(origin)),
  },
  // CORS does not cover the WebSocket transport, so the origin is checked here too.
  allowRequest: (req, done) => done(null, originAllowed(req.headers.origin)),
})
export class NotificationsGateway
  implements OnGatewayInit, OnGatewayConnection
{
  @WebSocketServer() private server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly store: DataStore,
  ) {}

  /** Authenticate before the connection is accepted. */
  afterInit(server: Server) {
    server.use(async (socket, next) => {
      try {
        // Either the Socket.IO auth object, or a standard "Authorization: Bearer" header
        // (which is what Postman's Authorization tab sends).
        const header = String(socket.handshake.headers.authorization ?? '');
        const token =
          String(socket.handshake.auth?.token ?? '') ||
          header.replace(/^Bearer\s+/i, '');
        const payload = await this.jwt.verifyAsync(token, {
          secret: process.env.JWT_ACCESS_SECRET,
          algorithms: ['HS256'],
        });
        const user = this.store.users.find(
          (u) =>
            u.id === payload.sub &&
            u.isActive &&
            u.tokenVersion === payload.ver,
        );
        if (!user) throw new Error('inactive');
        socket.data.userId = user.id;
        socket.data.expiresAt = payload.exp * 1000;
        next();
      } catch {
        next(new Error('Unauthorized'));
      }
    });
  }

  handleConnection(socket: Socket) {
    void socket.join(userRoom(socket.data.userId));
    // The socket must not outlive its access token.
    const timer = setTimeout(
      () => socket.disconnect(true),
      socket.data.expiresAt - Date.now(),
    );
    socket.on('disconnect', () => clearTimeout(timer));
  }

  @SubscribeMessage('watchDoctor')
  watch(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { doctorId?: unknown },
  ) {
    const id = body?.doctorId;
    if (typeof id !== 'string' || !isUUID(id))
      return { ok: false, error: 'doctorId must be a UUID' };
    void socket.join(doctorRoom(id));
    return { ok: true };
  }

  @SubscribeMessage('unwatchDoctor')
  unwatch(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { doctorId?: unknown },
  ) {
    void socket.leave(doctorRoom(String(body?.doctorId)));
    return { ok: true };
  }

  toUser(userId: string, event: string, payload: unknown) {
    this.server?.to(userRoom(userId)).emit(event, payload);
  }

  toDoctorWatchers(doctorId: string) {
    this.server?.to(doctorRoom(doctorId)).emit('slotsChanged', { doctorId });
  }

  disconnect(userId: string) {
    this.server?.in(userRoom(userId)).disconnectSockets(true);
  }
}
