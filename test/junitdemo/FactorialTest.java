package junitdemo;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class FactorialTest {

    // Equivalence Partitioning

    @Test(expected = IllegalArgumentException.class)
    public void testNegativeNumber() {
        Factorial.factorial(-10);
    }

    @Test
    public void testValidNumber() {
        assertEquals(5040, Factorial.factorial(7));
    }

    @Test(expected = IllegalArgumentException.class)
    public void testLargeNumber() {
        Factorial.factorial(58);
    }

    // Boundary Value Analysis

    @Test(expected = IllegalArgumentException.class)
    public void testNegativeOne() {
        Factorial.factorial(-1);
    }

    @Test
    public void testZero() {
        assertEquals(1, Factorial.factorial(0));
    }

    @Test
    public void testOne() {
        assertEquals(1, Factorial.factorial(1));
    }

    @Test
    public void testEleven() {
        assertEquals(39916800, Factorial.factorial(11));
    }

    @Test
    public void testTwelve() {
        assertEquals(479001600, Factorial.factorial(12));
    }

    @Test(expected = IllegalArgumentException.class)
    public void testThirteen() {
        Factorial.factorial(13);
    }
}