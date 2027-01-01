// «Cuenta»: la pantalla de la pestaña.
//
// En F1 está **vacía**: es la «capacidad ausente» (la duda F1-D2). Solo lleva
// el texto que explica que aquí vivirán los datos de la persona, **sin
// enlaces** y sin un «pronto».
import { Armazon } from "../armazon";
import { useTextos } from "../i18n";

/// La pantalla de «Cuenta».
///
/// No llama a ningún comando: en F1 no hay nada que pedir.
export function PantallaCuenta(): JSX.Element {
  const { t } = useTextos();
  return (
    <Armazon titulo={t("cuenta.titulo")}>
      <div className="estado-vacio">
        <p className="estado-vacio__texto">{t("cuenta.vacio.texto")}</p>
      </div>
    </Armazon>
  );
}
