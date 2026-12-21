import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SeleccionTipoEspacioDialogComponent } from './seleccion-tipo-espacio-dialog.component';

describe('SeleccionTipoEspacioDialogComponent', () => {
  let component: SeleccionTipoEspacioDialogComponent;
  let fixture: ComponentFixture<SeleccionTipoEspacioDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeleccionTipoEspacioDialogComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SeleccionTipoEspacioDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
