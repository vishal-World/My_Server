import { createClient } from 'redis';

const client = createClient({
    username: 'default',
    password: 'dMFnrQ8OG8IGhIg6Z9q6tiOfJMC5p8Gz',
    socket: {
        host: 'tree-sunny-growth-88087.db.redis.io',
        port: 17935
    }
});

client.on('error', err => console.log('Redis Client Error', err));

// await client.connect();

// await client.set('foo', 'bar');
// const result = await client.get('foo');
// console.log(result)  // >>> bar

export default client;