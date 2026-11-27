import { Controller, Post } from '@nestjs/common';
import { Public } from '../auth/public.decorator';
import { LoadService } from './load.service';

@Controller('load')
export class LoadController {
  constructor(private readonly loadService: LoadService) {}

  @Public()
  @Post()
  load() {
    return this.loadService.load();
  }
}