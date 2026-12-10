package com.narushi.order;

import com.jayway.jsonpath.JsonPath;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.RequestBuilder;

/** Sends requests from separate threads released at the same moment, for race tests. */
final class Concurrently {

    private Concurrently() {}

    /** All responses, in the order of the requests. Keep it to a few requests: each may use two DB connections. */
    static List<MvcResult> perform(MockMvc mvc, List<RequestBuilder> requests) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(requests.size());
        try {
            CountDownLatch start = new CountDownLatch(1);
            List<Future<MvcResult>> futures = new ArrayList<>();
            for (RequestBuilder request : requests) {
                futures.add(pool.submit(() -> {
                    start.await();
                    return mvc.perform(request).andReturn();
                }));
            }
            start.countDown();
            List<MvcResult> results = new ArrayList<>();
            for (Future<MvcResult> f : futures) {
                results.add(f.get());
            }
            return results;
        } finally {
            pool.shutdown();
        }
    }

    static List<Integer> statuses(List<MvcResult> results) {
        return results.stream().map(r -> r.getResponse().getStatus()).toList();
    }

    /** The problem codes of the failed responses. */
    static List<String> codes(List<MvcResult> results) throws Exception {
        List<String> codes = new ArrayList<>();
        for (MvcResult r : results) {
            if (r.getResponse().getStatus() >= 400) {
                codes.add(JsonPath.read(r.getResponse().getContentAsString(), "$.code"));
            }
        }
        return codes;
    }
}
