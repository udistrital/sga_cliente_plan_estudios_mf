import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PrerrequisitosDialogComponent } from './prerrequisitos-dialog.component';

describe('PrerrequisitosDialogComponent', () => {
  let component: PrerrequisitosDialogComponent;
  let fixture: ComponentFixture<PrerrequisitosDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PrerrequisitosDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PrerrequisitosDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
