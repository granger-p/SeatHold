const USER_COUNT = 50;
const API_URL = 'http://localhost:3000';

async function runTest() {
    const requests = Array.from({ length: USER_COUNT }, (_, index) => {
        return fetch(`${API_URL}/holds`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-User-Id': `concurrency-user-${index + 1}`
            },
            body: JSON.stringify({
                seatIds: ['B5']
            })
        });
    });

    const responses = await Promise.all(requests);
    console.log('HTTP statuses:', [...new Set(responses.map(r => r.status))]);
    console.log('First response body:', await responses[0].clone().text());

    const successCount = responses.filter(r => r.status === 201).length;
    const conflictCount = responses.filter(r => r.status === 409).length;

    console.log(`Total requests: ${USER_COUNT}`);
    console.log(`Successful holds: ${successCount}`);
    console.log(`Conflict responses: ${conflictCount}`);

    if (successCount === 1 && conflictCount === 49) {
        console.log('PASS: Concurrency test successful.');
    } else {
        console.error('FAIL: Unexpected results.');
        process.exitCode = 1;
    }
}

runTest().catch(error => {
    console.error(error);
    process.exitCode = 1;
});






