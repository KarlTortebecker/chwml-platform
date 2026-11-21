import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { AccesModule } from '../acces/acces.module';
import { GouvernanceModule } from '../gouvernance/gouvernance.module';

@Module({
  imports: [TypeOrmModule.forFeature([User]), AccesModule, GouvernanceModule],
  providers: [UsersService],
  controllers: [UsersController],
  exports: [UsersService],
})
export class UsersModule {}
