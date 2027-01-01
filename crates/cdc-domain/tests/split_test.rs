//! Las pruebas del reparto por pesos: el resto mayor.

use cdc_domain::ids::nuevo_id;
use cdc_domain::split::{repartir, ErrorDeReparto, Peso};

/// Los pesos de las personas, con un id nuevo para cada una.
fn pesos(weights: &[i64]) -> Vec<Peso> {
    weights
        .iter()
        .map(|weight| Peso {
            person_id: nuevo_id(),
            weight: *weight,
        })
        .collect()
}

#[test]
fn las_partes_suman_el_importe() {
    let pesos = pesos(&[1, 1, 1]);
    let partes = repartir(100, &pesos).expect("el reparto se calcula");

    assert_eq!(partes.len(), 3);
    // 100 entre tres partes iguales: 33 céntimos cada una y uno que sobra.
    assert_eq!(partes[0].amount_cents, 34);
    assert_eq!(partes[1].amount_cents, 33);
    assert_eq!(partes[2].amount_cents, 33);
    assert_eq!(partes.iter().map(|p| p.amount_cents).sum::<i64>(), 100);

    // Las partes salen en el mismo orden que los pesos.
    assert_eq!(partes[0].person_id, pesos[0].person_id);
    assert_eq!(partes[1].person_id, pesos[1].person_id);
    assert_eq!(partes[2].person_id, pesos[2].person_id);
}

#[test]
fn el_resto_mayor_va_al_que_mas_resta() {
    // 10 entre pesos de 1, 2 y 3: los restos son 4, 2 y 0; el céntimo que sobra
    // va a la parte con mayor resto (la primera).
    let partes = repartir(10, &pesos(&[1, 2, 3])).expect("el reparto se calcula");

    assert_eq!(partes[0].amount_cents, 2);
    assert_eq!(partes[1].amount_cents, 3);
    assert_eq!(partes[2].amount_cents, 5);
    assert_eq!(partes.iter().map(|p| p.amount_cents).sum::<i64>(), 10);
}

#[test]
fn a_igual_resto_manda_el_orden() {
    // 1 entre tres partes iguales: el céntimo va a la primera, que va antes en
    // la lista.
    let partes = repartir(1, &pesos(&[1, 1, 1])).expect("el reparto se calcula");

    assert_eq!(partes[0].amount_cents, 1);
    assert_eq!(partes[1].amount_cents, 0);
    assert_eq!(partes[2].amount_cents, 0);
    assert_eq!(partes.iter().map(|p| p.amount_cents).sum::<i64>(), 1);
}

#[test]
fn un_peso_negativo_no_entra() {
    assert_eq!(
        repartir(100, &pesos(&[-1, 1])),
        Err(ErrorDeReparto::PesoInvalido)
    );
    assert_eq!(
        repartir(-1, &pesos(&[1, 1])),
        Err(ErrorDeReparto::ImporteInvalido)
    );
    // Todos los pesos a cero: el reparto no se puede calcular.
    assert_eq!(
        repartir(100, &pesos(&[0, 0])),
        Err(ErrorDeReparto::PesosEnCero)
    );
}

#[test]
fn sin_participantes_no_se_reparte() {
    assert_eq!(repartir(100, &[]), Err(ErrorDeReparto::SinParticipantes));
}

#[test]
fn un_reparto_con_pesos_desiguales_suma_el_importe() {
    // 1000 entre pesos de 1, 1 y 2: la tercera se lleva la mitad.
    let partes = repartir(1000, &pesos(&[1, 1, 2])).expect("el reparto se calcula");

    assert_eq!(partes[0].amount_cents, 250);
    assert_eq!(partes[1].amount_cents, 250);
    assert_eq!(partes[2].amount_cents, 500);
    assert_eq!(partes.iter().map(|p| p.amount_cents).sum::<i64>(), 1000);
}
