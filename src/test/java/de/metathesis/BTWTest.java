package de.metathesis;

import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;

@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
public class BTWTest extends BaseTest{

    @Test
    @Order(0)
    public void warmUp() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE FD(X,Z) AND IND(X,Y) AND UCC(X)");
    }

    @Test
    @Order(14)
    public void testT1() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE UCC(X) AND IND(X,Y) AND UCC(Y)");
    }

    @Test
    @Order(17)
    public void testT4() {
        runQuery("SELECT W, X, Y, Z FROM CC(*) W, CC(*) X, CC(*) Y, CC(*) Z WHERE FD(X,W) AND IND(X,Y) AND FD(Z,Y)");
    }

    @Test
    @Order(19)
    public void testT6() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE IND(X,Z) AND IND(X,Y) AND UCC(Y)");
    }

    @Test
    @Order(24)
    public void testT11() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE IND(Z,X) AND IND(X,Y) AND UCC(X)");
    }

    @Test
    @Order(29)
    public void testT16() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE FD(Y,Z) AND IND(X,Y) AND UCC(Y)");
    }

    @Test
    @Order(31)
    public void testT18() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE FD(X,Z) AND IND(X,Y) AND UCC(X)");
    }

    @Test
    @Order(35)
    public void testT22() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE FD(X,Z) AND IND(X,Y) AND UCC(Z)");
    }

    @Test
    @Order(37)
    public void testT24() {
        runQuery("SELECT X, Y, Z FROM CC(*) X, CC(*) Y, CC(*) Z WHERE FD(Y,Z) AND IND(X,Y) AND UCC(Z)");
    }
}
