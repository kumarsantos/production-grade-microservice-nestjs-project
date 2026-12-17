import { DatabaseService, refreshTokens, users } from '@app/database';
import {
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { and, eq, isNull } from 'drizzle-orm';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import {
  IssuedTokens,
  TokenUser,
  generateOpaqueToken,
  getAccessTokenTtlSeconds,
  getRefreshTokenTtlMs,
} from '@app/common';

type RefreshOutcome =
  | ({ status: 'ok' } & IssuedTokens)
  | { status: 'invalid' | 'expired' }
  | { status: 'reuse'; familyId: string };

@Injectable()
export class TokenService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async issueTokenPair(user: TokenUser): Promise<IssuedTokens> {
    const tokenId = randomUUID();
    const rawRefreshToken = `${tokenId}.${generateOpaqueToken()}`;
    const tokenHash = await bcrypt.hash(rawRefreshToken, 10);
    const familyId = randomUUID();
    const expiresAt = new Date(Date.now() + getRefreshTokenTtlMs());

    await this.dbService.dbClient.insert(refreshTokens).values({
      id: tokenId,
      userId: user.id,
      tokenHash,
      familyId,
      expiresAt,
    });

    const accessToken = await this.signAccessToken(user);

    return {
      access_token: accessToken,
      refresh_token: rawRefreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
      },
    };
  }

  async rotateRefreshToken(rawRefreshToken: string): Promise<IssuedTokens> {
    const tokenId = this.extractTokenId(rawRefreshToken);
    if (!tokenId) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const outcome = await this.dbService.dbClient.transaction<RefreshOutcome>(
      async (tx) => {
        const [existing] = await tx
          .select()
          .from(refreshTokens)
          .where(eq(refreshTokens.id, tokenId))
          .limit(1);

        if (!existing) {
          return { status: 'invalid' };
        }

        const tokenMatches = await bcrypt.compare(
          rawRefreshToken,
          existing.tokenHash,
        );
        if (!tokenMatches) {
          return { status: 'invalid' };
        }

        if (existing.revokedAt) {
          return { status: 'reuse', familyId: existing.familyId };
        }

        if (existing.expiresAt.getTime() <= Date.now()) {
          return { status: 'expired' };
        }

        const revoked = await tx
          .update(refreshTokens)
          .set({ revokedAt: new Date() })
          .where(
            and(
              eq(refreshTokens.id, existing.id),
              isNull(refreshTokens.revokedAt),
            ),
          )
          .returning({ id: refreshTokens.id });

        if (revoked.length === 0) {
          return { status: 'reuse', familyId: existing.familyId };
        }

        const newTokenId = randomUUID();
        const newRawRefreshToken = `${newTokenId}.${generateOpaqueToken()}`;
        const newTokenHash = await bcrypt.hash(newRawRefreshToken, 10);
        const expiresAt = new Date(Date.now() + getRefreshTokenTtlMs());
        const inserted = await tx
          .insert(refreshTokens)
          .values({
            id: newTokenId,
            userId: existing.userId,
            tokenHash: newTokenHash,
            familyId: existing.familyId,
            expiresAt,
          })
          .returning({ id: refreshTokens.id });

        const rotated = inserted[0];
        if (!rotated) {
          throw new InternalServerErrorException(
            'Failed to rotate refresh token',
          );
        }

        await tx
          .update(refreshTokens)
          .set({ replacedById: rotated.id })
          .where(eq(refreshTokens.id, existing.id));

        const [user] = await tx
          .select({
            id: users.id,
            email: users.email,
            username: users.username,
            role: users.role,
          })
          .from(users)
          .where(eq(users.id, existing.userId))
          .limit(1);

        if (!user) {
          return { status: 'invalid' };
        }

        const accessToken = await this.signAccessToken(user);

        return {
          status: 'ok',
          access_token: accessToken,
          refresh_token: newRawRefreshToken,
          user,
        };
      },
    );

    if (outcome.status === 'reuse') {
      await this.revokeTokenFamily(outcome.familyId);
      throw new UnauthorizedException('Refresh token reuse detected');
    }

    if (outcome.status !== 'ok') {
      throw new UnauthorizedException(
        outcome.status === 'expired'
          ? 'Refresh token expired'
          : 'Invalid refresh token',
      );
    }

    return {
      access_token: outcome.access_token,
      refresh_token: outcome.refresh_token,
      user: outcome.user,
    };
  }

  async revokeRefreshToken(rawRefreshToken: string): Promise<void> {
    const tokenId = this.extractTokenId(rawRefreshToken);
    if (!tokenId) {
      return;
    }

    const [existing] = await this.dbService.dbClient
      .select({
        id: refreshTokens.id,
        familyId: refreshTokens.familyId,
        tokenHash: refreshTokens.tokenHash,
      })
      .from(refreshTokens)
      .where(eq(refreshTokens.id, tokenId))
      .limit(1);

    if (
      existing &&
      (await bcrypt.compare(rawRefreshToken, existing.tokenHash))
    ) {
      await this.revokeTokenFamily(existing.familyId);
    }
  }

  private extractTokenId(rawRefreshToken: string): string | null {
    const separatorIndex = rawRefreshToken.indexOf('.');
    if (separatorIndex <= 0 || separatorIndex === rawRefreshToken.length - 1) {
      return null;
    }

    const tokenId = rawRefreshToken.slice(0, separatorIndex);
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidPattern.test(tokenId) ? tokenId : null;
  }

  private async signAccessToken(user: {
    id: string;
    email: string;
    role: string;
  }): Promise<string> {
    return this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        role: user.role,
        type: 'access',
        jti: randomUUID(),
      },
      { expiresIn: getAccessTokenTtlSeconds() },
    );
  }

  private async revokeTokenFamily(familyId: string): Promise<void> {
    await this.dbService.dbClient
      .update(refreshTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(refreshTokens.familyId, familyId),
          isNull(refreshTokens.revokedAt),
        ),
      );
  }
}
